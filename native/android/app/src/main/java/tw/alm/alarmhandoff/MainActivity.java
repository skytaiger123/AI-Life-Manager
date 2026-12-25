package tw.alm.alarmhandoff;

import android.app.Activity;
import android.os.Bundle;
import android.content.Intent;
import android.content.ActivityNotFoundException;
import android.provider.AlarmClock;
import android.widget.*;
import org.json.JSONObject;
import java.time.*;

public final class MainActivity extends Activity {
    private EditText input;
    private TextView status;
    private CheckBox verified;
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        ScrollView scroll = new ScrollView(this);
        LinearLayout content = new LinearLayout(this);
        content.setOrientation(LinearLayout.VERTICAL);
        int pad = (int)(24 * getResources().getDisplayMetrics().density);
        content.setPadding(pad,pad,pad,pad);
        scroll.addView(content); setContentView(scroll);
        TextView title = new TextView(this);
        title.setText("手機鬧鐘交接助手"); title.setTextSize(24); content.addView(title);
        TextView help = new TextView(this);
        help.setText("在事務管家複製 Android 設定資料，長按貼上。先核對日期、裝置時區及名稱。本助手不會自動建立、查詢或刪除手機鬧鐘。");
        content.addView(help);
        input = new EditText(this); input.setHint("貼上 ALM 設定資料"); input.setMinLines(5);
        input.setSaveEnabled(false); content.addView(input);
        verified = new CheckBox(this); verified.setText("我已核對資料，現在交由手機時鐘確認"); content.addView(verified);
        Button launch = new Button(this); launch.setText("開啟手機時鐘設定"); content.addView(launch);
        status = new TextView(this); content.addView(status);
        launch.setOnClickListener(v -> handoff());
        Button show = new Button(this); show.setText("查看手機鬧鐘"); content.addView(show);
        show.setOnClickListener(v -> dispatch(new Intent(AlarmClock.ACTION_SHOW_ALARMS)));
        input.addTextChangedListener(new android.text.TextWatcher(){
            public void beforeTextChanged(CharSequence s,int start,int count,int after){}
            public void onTextChanged(CharSequence s,int start,int before,int count){verified.setChecked(false);status.setText("");}
            public void afterTextChanged(android.text.Editable s){}
        });
    }
    private void handoff() {
        if (!verified.isChecked()) {status.setText("請先核對並勾選確認。");return;}
        try {
            String raw = input.getText().toString();
            if (raw.length()>4096) throw new IllegalArgumentException("資料過長");
            JSONObject json = new JSONObject(raw);
            if (!"alm-native-alarm-v1".equals(json.getString("format"))) throw new IllegalArgumentException("格式不符");
            String title = json.getString("title");
            if (title.trim().isEmpty() || title.length()>200 || title.chars().anyMatch(Character::isISOControl)) throw new IllegalArgumentException("名稱無效");
            ZoneId zone = ZoneId.of(json.getString("zone"));
            // Compare the actual target wall clock in the device zone, not textual zone aliases.
            Instant instant = Instant.parse(json.getString("atUtc"));
            ZoneId device=ZoneId.systemDefault();
            if (!instant.atZone(zone).toLocalDateTime().equals(instant.atZone(device).toLocalDateTime())) throw new IllegalArgumentException("手機時區與交接資料不同，請重新產生");
            LocalTime t = ClockGuard.validate(instant, Instant.now(), device);
            Intent intent = new Intent(AlarmClock.ACTION_SET_ALARM)
                .putExtra(AlarmClock.EXTRA_HOUR,t.getHour()).putExtra(AlarmClock.EXTRA_MINUTES,t.getMinute())
                .putExtra(AlarmClock.EXTRA_MESSAGE,title).putExtra(AlarmClock.EXTRA_SKIP_UI,false);
            verified.setChecked(false);
            dispatch(intent);
        } catch(Exception e) {status.setText("未交接：請確認資料格式、時間及時區。"+(e instanceof IllegalArgumentException?e.getMessage():""));}
    }
    private void dispatch(Intent intent){
        try {startActivity(intent); status.setText("已要求開啟手機時鐘。請在時鐘內確認；本助手無法確認鬧鐘已建立。");}
        catch(ActivityNotFoundException|SecurityException e){status.setText("手機不支援此操作，請手動開啟時鐘設定。");}
    }
}
