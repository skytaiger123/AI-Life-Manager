package tw.alm.lifemanager;
import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.*;
import android.provider.Settings;
import android.view.*;
import android.webkit.*;
import android.widget.Toast;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import org.json.JSONObject;

public final class MainActivity extends Activity {
 private static final String HOST="alm.local";
 private static final int OPEN=101,SAVE=102,NOTIFY=103;
 private WebView web;private ValueCallback<Uri[]> chooser;
 private String exportId,exportData;
 @Override public void onCreate(Bundle state){
  super.onCreate(state);AlarmStore.channels(this);
  web=new WebView(this);setContentView(web);
  if(Build.VERSION.SDK_INT>=30){web.setOnApplyWindowInsetsListener((v,insets)->{var bars=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.ime());v.setPadding(bars.left,bars.top,bars.right,bars.bottom);return insets;});web.requestApplyInsets();}
  WebSettings s=web.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setAllowFileAccess(false);s.setAllowContentAccess(true);s.setAllowFileAccessFromFileURLs(false);s.setAllowUniversalAccessFromFileURLs(false);s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);s.setSupportMultipleWindows(false);
  WebView.setWebContentsDebuggingEnabled(false);
  web.addJavascriptInterface(new Bridge(),"ALMAndroid");
  web.setWebViewClient(new WebViewClient(){
   @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest req){return !local(req.getUrl());}
   @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest req){
    Uri u=req.getUrl();if(!local(u)||!"GET".equals(req.getMethod()))return blocked();
    String path=u.getPath();if(path==null||path.contains("..")||path.contains("\\")||path.startsWith("/preview/")||path.startsWith("/api/"))return blocked();
    boolean route=req.isForMainFrame()&&!path.contains(".");
    String asset=route||"/".equals(path)?"index.html":path.substring(1);
    try{
     String mime=asset.endsWith(".js")?"text/javascript":asset.endsWith(".css")?"text/css":asset.endsWith(".html")?"text/html":asset.endsWith(".json")||asset.endsWith(".webmanifest")?"application/json":asset.endsWith(".png")?"image/png":asset.endsWith(".svg")?"image/svg+xml":"application/octet-stream";
     Map<String,String> headers=new HashMap<>();headers.put("Content-Security-Policy","default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'");headers.put("X-Content-Type-Options","nosniff");
     return new WebResourceResponse(mime,"UTF-8",200,"OK",headers,getAssets().open(asset));
    }catch(Exception e){return blocked();}
   }
  });
  web.setWebChromeClient(new WebChromeClient(){
   @Override public boolean onShowFileChooser(WebView w,ValueCallback<Uri[]> cb,FileChooserParams f){
    if(chooser!=null)chooser.onReceiveValue(null);chooser=cb;
    try{Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("*/*").addCategory(Intent.CATEGORY_OPENABLE);startActivityForResult(i,OPEN);return true;}
    catch(Exception e){chooser=null;cb.onReceiveValue(null);return true;}
   }
  });
  web.loadUrl("https://"+HOST+"/");
 }
 static boolean local(Uri u){return "https".equals(u.getScheme())&&HOST.equals(u.getHost())&&(u.getPort()==-1||u.getPort()==443)&&u.getUserInfo()==null;}
 static WebResourceResponse blocked(){return new WebResourceResponse("text/plain","UTF-8",403,"Blocked",Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));}
 @Override protected void onResume(){super.onResume();AlarmStore.channels(this);AlarmStore.schedule(this);if(web!=null)web.evaluateJavascript("window.dispatchEvent(new Event('alm-android-resume'))",null);}
 @Override public void onRequestPermissionsResult(int request,String[] permissions,int[] result){super.onRequestPermissionsResult(request,permissions,result);if(request==NOTIFY){AlarmStore.schedule(this);if(web!=null)web.evaluateJavascript("window.dispatchEvent(new Event('alm-android-resume'))",null);}}
 @Override public void onBackPressed(){if(web!=null&&web.canGoBack())web.goBack();else super.onBackPressed();}
 private void notifyExport(String id,boolean ok){if(web!=null)web.evaluateJavascript("window.dispatchEvent(new CustomEvent('alm-android-export',{detail:{id:"+JSONObject.quote(id)+",ok:"+ok+"}}))",null);}
 @Override protected void onActivityResult(int request,int result,Intent data){
  super.onActivityResult(request,result,data);
  if(request==OPEN&&chooser!=null){Uri uri=result==RESULT_OK&&data!=null?data.getData():null;chooser.onReceiveValue(uri==null?null:new Uri[]{uri});chooser=null;}
  if(request==SAVE&&exportId!=null){
   String id=exportId,content=exportData;exportId=null;exportData=null;
   if(result!=RESULT_OK||data==null||data.getData()==null){notifyExport(id,false);return;}
   Uri uri=data.getData();new Thread(()->{boolean ok=false;try(OutputStream out=getContentResolver().openOutputStream(uri,"wt")){if(out!=null){out.write(content.getBytes(StandardCharsets.UTF_8));out.flush();ok=true;}}catch(Exception ignored){}boolean success=ok;runOnUiThread(()->notifyExport(id,success));}).start();
  }
 }
 public final class Bridge {
  @JavascriptInterface public String status(){return AlarmStore.status(MainActivity.this);}
  @JavascriptInterface public String enable(String queue){return AlarmStore.replace(MainActivity.this,queue,true);}
  @JavascriptInterface public String replace(String queue){return AlarmStore.replace(MainActivity.this,queue,false);}
  @JavascriptInterface public String disable(){return AlarmStore.disable(MainActivity.this);}
  @JavascriptInterface public String test(){return AlarmStore.test(MainActivity.this);}
  @JavascriptInterface public void stop(){AlarmStore.cancelTest(MainActivity.this);stopService(new Intent(MainActivity.this,RingingService.class));AlarmStore.nm(MainActivity.this).cancel(1702);}
  @JavascriptInterface public void requestExact(){runOnUiThread(()->{if(Build.VERSION.SDK_INT>=31&&!AlarmStore.exact(MainActivity.this))try{startActivity(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,Uri.parse("package:"+getPackageName())));}catch(Exception e){Toast.makeText(MainActivity.this,"請至系統設定允許鬧鐘與提醒",Toast.LENGTH_LONG).show();}});}
  @JavascriptInterface public void requestNotifications(){runOnUiThread(()->{if(Build.VERSION.SDK_INT>=33&&checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED)requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},NOTIFY);else openNotificationSettings();});}
  @JavascriptInterface public void openNotificationSettings(){runOnUiThread(()->{try{startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE,getPackageName()));}catch(Exception ignored){}});}
  @JavascriptInterface public void saveDocument(String id,String name,String type,String content){runOnUiThread(()->{
   if(type==null||id==null||id.length()>80||name==null||name.isEmpty()||name.length()>120||name.contains("/")||name.contains("\\")||name.chars().anyMatch(Character::isISOControl)||content==null||content.length()>32*1024*1024||exportId!=null){if(id!=null)notifyExport(id,false);return;}
   String mime="application/json".equals(type)?"application/json":type.startsWith("text/csv")?"text/csv":"text/calendar".equals(type)?"text/calendar":"text/plain";
   exportId=id;exportData=content;
   try{startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).setType(mime).addCategory(Intent.CATEGORY_OPENABLE).putExtra(Intent.EXTRA_TITLE,name),SAVE);}catch(Exception e){exportId=null;exportData=null;notifyExport(id,false);}
  });}
 }
}
