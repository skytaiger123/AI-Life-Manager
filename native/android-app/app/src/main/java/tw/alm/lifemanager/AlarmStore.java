package tw.alm.lifemanager;
import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.os.Build;
import org.json.*;
import java.util.*;

public final class AlarmStore {
 static final String CHANNEL="alm_ringing_v1", FALLBACK="alm_alarm_fallback_v1", FIRE="tw.alm.lifemanager.FIRE";
 static final int NOTIFICATION=1701;
 static SharedPreferences prefs(Context c){return c.getSharedPreferences("alm_alarms_v1",Context.MODE_PRIVATE);}
 static AlarmManager am(Context c){return c.getSystemService(AlarmManager.class);}
 static NotificationManager nm(Context c){return c.getSystemService(NotificationManager.class);}
 static boolean exact(Context c){return Build.VERSION.SDK_INT<31||am(c).canScheduleExactAlarms();}
 static boolean notifications(Context c){return nm(c).areNotificationsEnabled()&&(Build.VERSION.SDK_INT<33||c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)==PackageManager.PERMISSION_GRANTED);}
 static boolean channel(Context c){NotificationChannel ch=nm(c).getNotificationChannel(CHANNEL);return ch!=null&&ch.getImportance()!=NotificationManager.IMPORTANCE_NONE;}
 static void channels(Context c){
  NotificationChannel ch=new NotificationChannel(CHANNEL,"事務管家響鈴",NotificationManager.IMPORTANCE_HIGH);
  ch.setSound(null,null);ch.setDescription("原生鬧鐘正在響鈴，可按停止");nm(c).createNotificationChannel(ch);
  NotificationChannel f=new NotificationChannel(FALLBACK,"事務管家備用提醒",NotificationManager.IMPORTANCE_HIGH);
  f.setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM),new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build());nm(c).createNotificationChannel(f);
 }
 static PendingIntent fire(Context c){return PendingIntent.getBroadcast(c,11,new Intent(c,AlarmReceiver.class).setAction(FIRE),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);}
 static PendingIntent open(Context c){return PendingIntent.getActivity(c,12,new Intent(c,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);}
 static void save(SharedPreferences.Editor e){if(!e.commit())throw new IllegalStateException("無法寫入原生鬧鐘資料");}
 static List<AlarmWindow.Entry> rows(Context c){
  SharedPreferences p=prefs(c);List<AlarmWindow.Entry> out=new ArrayList<>();
  if(p.getBoolean("enabled",false))try{JSONArray a=new JSONArray(p.getString("queue","[]"));for(int i=0;i<a.length();i++){JSONObject e=a.getJSONObject(i);out.add(new AlarmWindow.Entry(e.getString("id"),e.getString("title"),e.getLong("at")));}}catch(JSONException e){throw new IllegalStateException("原生排程資料損壞");}
  long test=p.getLong("testAt",0);if(test>0)out.add(new AlarmWindow.Entry("test|"+test,"事務管家測試鬧鐘",test));return out;
 }
 static Set<String> fired(Context c){return new HashSet<>(prefs(c).getStringSet("fired",Collections.emptySet()));}
 static synchronized String replace(Context c,String raw,boolean enable){
  SharedPreferences p=prefs(c);
  try{
   if(!enable&&!p.getBoolean("enabled",false))throw new IllegalStateException("尚未啟用原生同步");
   if(raw==null||raw.length()>2_500_000)throw new IllegalArgumentException("提醒資料過大");
   JSONObject q=new JSONObject(raw);if(!"alm-android-queue-v1".equals(q.getString("format")))throw new IllegalArgumentException("格式不符");
   long now=System.currentTimeMillis(),until=q.getLong("until");int omitted=q.getInt("omitted");JSONArray a=q.getJSONArray("entries");
   if(a.length()>2000||omitted<0||until<now||until>now+91*AlarmWindow.DAY)throw new IllegalArgumentException("排程範圍無效");
   Set<String> ids=new HashSet<>();
   for(int i=0;i<a.length();i++){JSONObject e=a.getJSONObject(i);String id=e.getString("id"),title=e.getString("title");long at=e.getLong("at");
    if(id.isEmpty()||id.length()>700||id.startsWith("test|")||!ids.add(id)||title.trim().isEmpty()||title.length()>200||at>until||at<now-AlarmWindow.GRACE-30000L)throw new IllegalArgumentException("排程項目無效");
   }
   Set<String> old=fired(c); // retain only IDs in authoritative queue; future IDs cannot ring twice on refresh
   old.retainAll(ids);
   save(p.edit().putBoolean("enabled",true).putString("queue",a.toString()).putLong("until",until).putInt("omitted",omitted).putStringSet("fired",old).putString("error",""));
   schedule(c);
  }catch(Exception e){error(c,"同步失敗：請核對原生權限或資料，舊排程可能仍在。");}
  return status(c);
 }
 static synchronized String disable(Context c){
  try{save(prefs(c).edit().putBoolean("enabled",false).remove("queue").remove("fired").remove("until").remove("omitted").remove("testAt").remove("scheduledAt").putString("error",""));am(c).cancel(fire(c));c.stopService(new Intent(c,RingingService.class));}
  catch(Exception e){error(c,"取消原生排程失敗，請在系統設定確認");}
  return status(c);
 }
 static synchronized String test(Context c){
  if(exact(c)&&notifications(c)&&channel(c)){try{save(prefs(c).edit().putLong("testAt",System.currentTimeMillis()+15000L));schedule(c);}catch(Exception e){error(c,"測試排程失敗");}}
  else error(c,"請先允許精準鬧鐘及通知");return status(c);
 }
 static synchronized void cancelTest(Context c){prefs(c).edit().remove("testAt").apply();schedule(c);}
 static void signal(Context c,String m){prefs(c).edit().putString("lastSignal",m).putLong("lastSignalAt",System.currentTimeMillis()).apply();}
 static void error(Context c,String m){prefs(c).edit().putString("error",m).apply();}
 static synchronized void schedule(Context c){
  SharedPreferences p=prefs(c);
  try{
   if(!exact(c)||!notifications(c)||!channel(c)){am(c).cancel(fire(c));save(p.edit().putLong("scheduledAt",0).putString("error",p.getBoolean("enabled",false)||p.getLong("testAt",0)>0?"精準鬧鐘或通知尚未允許":""));return;}
   long now=System.currentTimeMillis(),test=p.getLong("testAt",0);if(test>0&&test<now-AlarmWindow.GRACE)save(p.edit().remove("testAt"));
   long next=AlarmWindow.next(rows(c),fired(c),now);
   if(next==0)am(c).cancel(fire(c));else am(c).setAlarmClock(new AlarmManager.AlarmClockInfo(next,open(c)),fire(c));
   save(p.edit().putLong("scheduledAt",next).putString("error",""));
  }catch(Exception e){prefs(c).edit().putLong("scheduledAt",0).putString("error","系統未確認原生排程；請重新同步").apply();}
 }
 static synchronized List<AlarmWindow.Entry> takeDue(Context c){
  long now=System.currentTimeMillis();Set<String> old=fired(c);List<AlarmWindow.Entry> due=AlarmWindow.due(rows(c),old,now);
  SharedPreferences.Editor ed=prefs(c).edit();
  for(var e:due){if(e.id().startsWith("test|"))ed.remove("testAt");else old.add(e.id());}
  save(ed.putStringSet("fired",old));schedule(c);return due;
 }
 static synchronized String status(Context c){
  SharedPreferences p=prefs(c);JSONObject o=new JSONObject();
  try{o.put("enabled",p.getBoolean("enabled",false));o.put("exact",exact(c));o.put("notifications",notifications(c));o.put("channel",channel(c));o.put("queued",AlarmWindow.eligible(rows(c),fired(c),System.currentTimeMillis()).size());o.put("scheduledAt",exact(c)&&notifications(c)&&channel(c)?p.getLong("scheduledAt",0):0);o.put("until",p.getLong("until",0));o.put("omitted",p.getInt("omitted",0));o.put("error",p.getString("error",""));o.put("testAt",p.getLong("testAt",0));o.put("lastSignal",p.getString("lastSignal",""));o.put("lastSignalAt",p.getLong("lastSignalAt",0));}catch(Exception e){return "{\"enabled\":false,\"exact\":false,\"notifications\":false,\"channel\":false,\"queued\":0,\"scheduledAt\":0,\"until\":0,\"omitted\":0,\"testAt\":0,\"error\":\"原生排程狀態無法讀取\"}";}
  return o.toString();
 }
}
