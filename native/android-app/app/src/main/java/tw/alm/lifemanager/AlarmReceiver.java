package tw.alm.lifemanager;
import android.app.Notification;
import android.content.*;
public final class AlarmReceiver extends BroadcastReceiver {
 @Override public void onReceive(Context c,Intent i){
  AlarmStore.channels(c);
  if(!AlarmStore.FIRE.equals(i.getAction())){AlarmStore.schedule(c);return;}
  try{
   if(!AlarmStore.exact(c)||!AlarmStore.notifications(c)||!AlarmStore.channel(c)){AlarmStore.schedule(c);return;}
   var due=AlarmStore.takeDue(c);if(due.isEmpty())return;AlarmStore.signal(c,"系統鬧鐘已觸發，準備響鈴");
   String title=due.get(0).title()+(due.size()>1?" 等 "+due.size()+" 項提醒":"");
   try{c.startForegroundService(new Intent(c,RingingService.class).putExtra("title",title));}
   catch(Exception e){AlarmStore.nm(c).notify(1702,new Notification.Builder(c,AlarmStore.FALLBACK).setSmallIcon(android.R.drawable.ic_lock_idle_alarm).setContentTitle(title).setContentText("原生響鈴服務未啟動，請查看事務管家").setContentIntent(AlarmStore.open(c)).setAutoCancel(true).build());AlarmStore.signal(c,"背景響鈴服務啟動失敗，已嘗試備用通知");AlarmStore.error(c,"背景響鈴服務啟動失敗，已嘗試備用通知");}
  }catch(Exception e){AlarmStore.signal(c,"背景鬧鐘處理失敗");AlarmStore.error(c,"背景鬧鐘處理失敗，請開啟 App 檢查");}
 }
}
