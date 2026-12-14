package cn.shiri.days;
import android.app.*;
import android.appwidget.AppWidgetManager;
import android.content.*;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.*;
import android.provider.Settings;
import android.util.*;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.UUID;

public final class Main extends Activity {
    WebView web;
    FrameLayout root;
    ValueCallback<Uri[]> picker;
    boolean ready;
    static final String SITE="https://shiri.local/";
    static final String WIDGET="cn.shiri.days.WIDGET";
    static final int PICK=30, CREATE=31;
    File outFile(){return new File(getCacheDir(),"pending-export");}
    void message(String text){runOnUiThread(()->Toast.makeText(this,text,Toast.LENGTH_SHORT).show());}
    protected void onCreate(Bundle state){
        super.onCreate(state);
        Clock.channel(this);
        root=new FrameLayout(this);
        web=new WebView(this);
        root.addView(web);
        setContentView(root);
        if(Build.VERSION.SDK_INT>=30){
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((v,wi)->{
                android.graphics.Insets inset=wi.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
                v.setPadding(inset.left,inset.top,inset.right,inset.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        WebSettings s=web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        s.setDomStorageEnabled(true);
        s.setTextZoom(100);
        web.setWebViewClient(new WebViewClient(){
            public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest req){return true;}
            public WebResourceResponse shouldInterceptRequest(WebView w,WebResourceRequest req){
                String u=req.getUrl().toString();
                if(u.startsWith(SITE)){
                    String path=u.substring(SITE.length());
                    if(path.matches("[a-zA-Z0-9]+\\.(html|css|js|webp)"))try{
                        String mime=path.endsWith(".js")?"application/javascript":path.endsWith(".css")?"text/css":path.endsWith(".webp")?"image/webp":"text/html";
                        return new WebResourceResponse(mime,"UTF-8",getAssets().open(path));
                    }catch(IOException ignored){}
                }
                return new WebResourceResponse("text/plain","UTF-8",new ByteArrayInputStream(new byte[0]));
            }
            public void onPageFinished(WebView w,String url){ready=true;route();}
        });
        web.setWebChromeClient(new WebChromeClient(){
            public boolean onShowFileChooser(WebView w,ValueCallback<Uri[]> result,FileChooserParams args){
                if(picker!=null)picker.onReceiveValue(null);
                picker=result;
                String types=java.util.Arrays.toString(args.getAcceptTypes());
                Intent pick=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(types.contains("image")?"image/*":"*/*");
                try{startActivityForResult(pick,PICK);}catch(Exception ex){picker.onReceiveValue(null);picker=null;message("无法打开文件选择器");}
                return true;
            }
        });
        web.addJavascriptInterface(new Bridge(),"Shiri");
        web.loadUrl(SITE+"index.html");
    }
    void route(){
        if(ready&&WIDGET.equals(getIntent().getAction())){
            getIntent().setAction(null);
            web.evaluateJavascript("launchWidget()",null);
        }
    }
    @Override public void onConfigurationChanged(android.content.res.Configuration config){
        super.onConfigurationChanged(config);
        if(ready)web.evaluateJavascript("theme()",null);
    }
    protected void onNewIntent(Intent i){super.onNewIntent(i);setIntent(i);route();}
    public void onBackPressed(){web.evaluateJavascript("typeof back==='function' && back()",r->{if(!"true".equals(r))finish();});}
    protected void onResume(){super.onResume();if(ready)web.evaluateJavascript("refresh();checkWidget()",null);}
    protected void onDestroy(){if(picker!=null)picker.onReceiveValue(null);root.removeView(web);web.destroy();super.onDestroy();}
    protected void onActivityResult(int code,int result,Intent i){
        super.onActivityResult(code,result,i);
        Uri u=result==RESULT_OK&&i!=null?i.getData():null;
        if(code==PICK&&picker!=null){picker.onReceiveValue(u==null||!"content".equals(u.getScheme())?null:new Uri[]{u});picker=null;}
        if(code==CREATE){
            if(u==null){outFile().delete();return;}
            new Thread(()->{
                try(InputStream in=new FileInputStream(outFile());OutputStream out=getContentResolver().openOutputStream(u)){
                    byte[] buf=new byte[32768];int n;
                    while((n=in.read(buf))>0)out.write(buf,0,n);
                    out.flush();message("文件已保存");
                }catch(Exception err){message("保存失败，请检查剩余空间");}finally{outFile().delete();}
            }).start();
        }
    }
    public final class Bridge {
        AtomicFile db(){return new AtomicFile(new File(getFilesDir(),"records.json"));}
        @JavascriptInterface public String load(){
            if(!db().getBaseFile().exists())return "";
            try{return new String(db().readFully(),StandardCharsets.UTF_8);}catch(Exception err){return "!";}
        }
        @JavascriptInterface public boolean save(String data){
            AtomicFile a=db();FileOutputStream f=null;
            try{
                byte[] bytes=data.getBytes(StandardCharsets.UTF_8);
                if(bytes.length>30*1024*1024)return false;
                f=a.startWrite();f.write(bytes);a.finishWrite(f);return true;
            }catch(Exception ex){if(f!=null)a.failWrite(f);return false;}
        }
        @JavascriptInterface public void sync(String card,String plans){
            Clock.store(Main.this,card,plans);
        }
        @JavascriptInterface public boolean isDark(){
            int mode=getResources().getConfiguration().uiMode&android.content.res.Configuration.UI_MODE_NIGHT_MASK;
            return mode==android.content.res.Configuration.UI_MODE_NIGHT_YES;
        }
        @JavascriptInterface public void appearance(boolean dark){runOnUiThread(()->{
            int bg=Color.parseColor(dark?"#19191c":"#faf9f7");
            root.setBackgroundColor(bg);web.setBackgroundColor(bg);
            Window win=getWindow();
            win.setStatusBarColor(bg);win.setNavigationBarColor(bg);
            if(Build.VERSION.SDK_INT>=30){
                int mask=WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS|WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                win.getInsetsController().setSystemBarsAppearance(dark?0:mask,mask);
            }else win.getDecorView().setSystemUiVisibility(dark?0:View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR|View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        });}
        @JavascriptInterface public boolean enabled(){return getSystemService(NotificationManager.class).areNotificationsEnabled();}
        @JavascriptInterface public void request(){runOnUiThread(()->{
            if(Build.VERSION.SDK_INT>=33&&checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=PackageManager.PERMISSION_GRANTED&&!getPreferences(0).getBoolean("asked",false)){
                getPreferences(0).edit().putBoolean("asked",true).apply();
                requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"},22);
            }else if(!enabled())startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE,getPackageName()));
        });}
        @JavascriptInterface public String widgetStatus(){return WidgetPin.status(Main.this);}
        @JavascriptInterface public void pinWidget(String style){
            boolean small="small".equals(style);
            runOnUiThread(()->{
                String result=WidgetPin.request(Main.this,small);
                web.evaluateJavascript("widgetResult('"+result+"')",null);
            });
        }
        @JavascriptInterface public void refreshWidgets(){
            try{WidgetPin.rescan(Main.this);}catch(Exception e){Log.w("Shiri","Cannot rescan widgets",e);}
        }
        @JavascriptInterface public void showHome(){
            runOnUiThread(()->{
                try{startActivity(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK));}
                catch(Exception e){moveTaskToBack(true);}
            });
        }
        @JavascriptInterface public void exportFile(String name,String type,String data){
            if(!"application/json".equals(type)&&!"image/jpeg".equals(type))return;
            try(FileOutputStream f=new FileOutputStream(outFile())){f.write(type.equals("image/jpeg")?Base64.decode(data,Base64.DEFAULT):data.getBytes(StandardCharsets.UTF_8));}
            catch(Exception ex){message("生成文件失败");return;}
            runOnUiThread(()->{try{startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(type).putExtra(Intent.EXTRA_TITLE,name),CREATE);}catch(Exception ex){message("无法打开系统保存窗口");}});
        }
        @JavascriptInterface public void share(String jpeg){
            try{
                File dir=new File(getCacheDir(),"cards");dir.mkdirs();
                File[] old=dir.listFiles();if(old!=null)for(File f:old)if(f.lastModified()<System.currentTimeMillis()-86400000L)f.delete();
                File card=new File(dir,UUID.randomUUID().toString()+".jpg");
                try(FileOutputStream out=new FileOutputStream(card)){out.write(Base64.decode(jpeg,Base64.DEFAULT));}
                Uri uri=Uri.parse("content://cn.shiri.days.card/"+card.getName());
                Intent intent=new Intent(Intent.ACTION_SEND).setType("image/jpeg").putExtra(Intent.EXTRA_STREAM,uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                intent.setClipData(ClipData.newUri(getContentResolver(),"拾日",uri));
                runOnUiThread(()->{try{startActivity(Intent.createChooser(intent,"分享纪念卡"));}catch(Exception e){message("未找到可用的分享应用");}});
            }catch(Exception err){message("无法创建分享图片");}
        }
    }
}
