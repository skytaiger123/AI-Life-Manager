package tw.alm.lifemanager;
import android.app.*;
import android.content.*;
import android.media.*;
import android.os.*;
public final class RingingService extends Service {
 private MediaPlayer player;private final Handler handler=new Handler(Looper.getMainLooper());
 private final Runnable timeout=()->stopSelf();
 @Override public IBinder onBind(Intent intent){return null;}
 @Override public int onStartCommand(Intent i,int flags,int startId){
  if(i==null||"STOP".equals(i.getAction())){stopSelf();return START_NOT_STICKY;}
  String title=i.getStringExtra("title");if(title==null)title="事務管家提醒";
  PendingIntent stop=PendingIntent.getService(this,13,new Intent(this,RingingService.class).setAction("STOP"),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
  Notification n=new Notification.Builder(this,AlarmStore.CHANNEL).setSmallIcon(android.R.drawable.ic_lock_idle_alarm).setContentTitle(title).setContentText("鬧鐘響鈴中，最多 60 秒。按停止關閉鈴聲。").setCategory(Notification.CATEGORY_ALARM).setVisibility(Notification.VISIBILITY_PRIVATE).setOngoing(true).setContentIntent(AlarmStore.open(this)).addAction(new Notification.Action.Builder(null,"停止響鈴",stop).build()).build();
  startForeground(AlarmStore.NOTIFICATION,n);
  if(player==null)try{
   player=new MediaPlayer();player.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
   var uri=RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);if(uri==null)uri=RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
   player.setDataSource(this,uri);player.setWakeMode(this,PowerManager.PARTIAL_WAKE_LOCK);player.setLooping(true);player.prepare();player.start();AlarmStore.signal(this,"系統已啟動音訊播放（請實機驗證）");
  }catch(Exception e){AlarmStore.signal(this,"系統音訊播放失敗");AlarmStore.error(this,"無法播放手機鬧鐘音效；請檢查音量及鈴聲");if(player!=null){player.release();player=null;}try{AlarmStore.nm(this).notify(1702,new Notification.Builder(this,AlarmStore.FALLBACK).setSmallIcon(android.R.drawable.ic_lock_idle_alarm).setContentTitle(title).setContentText("請檢查手機音效設定").setContentIntent(AlarmStore.open(this)).build());}catch(Exception ignored){}}
  handler.removeCallbacks(timeout);handler.postDelayed(timeout,60000);return START_NOT_STICKY;
 }
 @Override public void onDestroy(){handler.removeCallbacks(timeout);if(player!=null){try{player.stop();}catch(Exception ignored){}player.release();player=null;}stopForeground(STOP_FOREGROUND_REMOVE);super.onDestroy();}
}
