package vn.truyenexport.mobile;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ContentValues;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.os.Build;
import android.provider.MediaStore;
import android.text.InputType;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.*;

public final class MainActivity extends Activity {
    private static final String LOCAL = "https://appassets.androidplatform.net/assets/";
    private WebView app, source;
    private LinearLayout appPanel, sourcePanel;
    private EditText address;
    private TextView sourceStatus;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private final Map<String, ExportJob> exports = new ConcurrentHashMap<>();
    private String scanner;
    private boolean browsing=false;
    private volatile String allowedOrigin = "";
    private volatile boolean rightsConfirmed = false;
    private static final int MAX_HTML = 8 * 1024 * 1024;
    private static final long MAX_EXPORT = 160L * 1024 * 1024;

    @Override public void onCreate(Bundle b) {
        super.onCreate(b);
        if (Build.VERSION.SDK_INT >= 35) {
            // target 35 enforces edge-to-edge; apply system-bar insets to root.
            getWindow().setStatusBarColor(Color.TRANSPARENT);
            getWindow().setNavigationBarColor(Color.TRANSPARENT);
        }
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(244,245,248));
        root.setOnApplyWindowInsetsListener((v,insets)->{
            if(Build.VERSION.SDK_INT>=30){
                android.graphics.Insets bars=insets.getInsets(android.view.WindowInsets.Type.systemBars()|android.view.WindowInsets.Type.displayCutout()|android.view.WindowInsets.Type.ime());
                v.setPadding(bars.left,bars.top,bars.right,bars.bottom);
            }
            return insets;
        });
        setContentView(root);
        appPanel = new LinearLayout(this); appPanel.setOrientation(LinearLayout.VERTICAL);
        sourcePanel = new LinearLayout(this); sourcePanel.setOrientation(LinearLayout.VERTICAL); sourcePanel.setBackgroundColor(Color.WHITE);
        root.addView(sourcePanel,new FrameLayout.LayoutParams(-1,-1));
        root.addView(appPanel,new FrameLayout.LayoutParams(-1,-1));
        app=new WebView(this); source=new WebView(this);
        setup(app,true); setup(source,false);
        appPanel.addView(app,new LinearLayout.LayoutParams(-1,-1));
        LinearLayout bar=new LinearLayout(this); bar.setOrientation(LinearLayout.HORIZONTAL); bar.setPadding(dp(8),dp(4),dp(8),dp(4));
        Button back=new Button(this);back.setText("‹");back.setContentDescription("Trang trước");back.setOnClickListener(v->{if(source.canGoBack())source.goBack();});
        Button home=new Button(this);home.setText("Về app");home.setOnClickListener(v->showApp());
        Button go=new Button(this);go.setText("Mở");go.setOnClickListener(v->{try{loadSource(address.getText().toString(),true);}catch(Exception e){toast(e.getMessage());}});
        address=new EditText(this);address.setSingleLine(true);address.setHint("https://…");address.setInputType(InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_VARIATION_URI);
        bar.addView(back,new LinearLayout.LayoutParams(dp(48),dp(48)));bar.addView(address,new LinearLayout.LayoutParams(0,dp(48),1));bar.addView(go,new LinearLayout.LayoutParams(dp(64),dp(48)));bar.addView(home,new LinearLayout.LayoutParams(dp(84),dp(48)));
        sourcePanel.addView(bar,new LinearLayout.LayoutParams(-1,-2));
        sourceStatus=new TextView(this);sourceStatus.setPadding(dp(12),dp(4),dp(12),dp(4));sourceStatus.setText("Trang nguồn");sourcePanel.addView(sourceStatus,new LinearLayout.LayoutParams(-1,-2));
        sourcePanel.addView(source,new LinearLayout.LayoutParams(-1,0,1));
        try(InputStream in=getAssets().open("scanner.js")){scanner=new String(readLimited(in,MAX_HTML),StandardCharsets.UTF_8);}catch(Exception e){throw new IllegalStateException(e);}
        app.addJavascriptInterface(new Bridge(),"AndroidHost");
        app.loadUrl(LOCAL+"index.html");
    }
    private int dp(int a){return Math.round(a*getResources().getDisplayMetrics().density);}
    private void toast(String s){Toast.makeText(this,s,Toast.LENGTH_LONG).show();}
    private void showApp(){browsing=false;appPanel.bringToFront();appPanel.requestFocus();}
    private void showSource(){browsing=true;sourcePanel.bringToFront();sourcePanel.requestFocus();}
    private boolean localUrl(String u){return u!=null&&u.startsWith(LOCAL);}
    private void setup(WebView w,boolean trusted){
        WebSettings s=w.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setAllowFileAccess(false);s.setAllowContentAccess(false);s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);s.setJavaScriptCanOpenWindowsAutomatically(false);s.setSupportMultipleWindows(false);s.setMediaPlaybackRequiresUserGesture(true);
        s.setBlockNetworkLoads(trusted);
        w.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onJsAlert(WebView v,String url,String msg,android.webkit.JsResult result){new AlertDialog.Builder(MainActivity.this).setMessage(msg).setPositiveButton("OK",(d,x)->result.confirm()).setOnCancelListener(d->result.cancel()).show();return true;}
            @Override public boolean onJsConfirm(WebView v,String url,String msg,android.webkit.JsResult result){new AlertDialog.Builder(MainActivity.this).setMessage(msg).setPositiveButton("Tiếp tục",(d,x)->result.confirm()).setNegativeButton("Hủy",(d,x)->result.cancel()).setOnCancelListener(d->result.cancel()).show();return true;}
        });
        w.setWebViewClient(new WebViewClient(){
            @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest req){
                if(!trusted)return null;
                String url=req.getUrl().toString();
                if(!localUrl(url))return blockedResponse();
                String name=url.substring(LOCAL.length());
                if(!name.matches("[a-zA-Z0-9._-]+"))return blockedResponse();
                try{String mime=name.endsWith(".html")?"text/html":name.endsWith(".css")?"text/css":name.endsWith(".js")?"text/javascript":"application/octet-stream";
                    Map<String,String> h=new HashMap<>();h.put("Content-Security-Policy","default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'none'; frame-src 'none'");h.put("Cache-Control","no-store");
                    return new WebResourceResponse(mime,"UTF-8",200,"OK",h,getAssets().open(name));
                }catch(Exception e){return blockedResponse();}
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest req){
                String url=req.getUrl().toString();
                if(trusted)return !localUrl(url);
                if(!req.isForMainFrame())return false;
                try{return !origin(url).equals(allowedOrigin);}catch(Exception e){return true;}
            }
            @Override public void onPageFinished(WebView v,String u){if(!trusted){address.setText(u);sourceStatus.setText("Trang đã mở · "+u);}}
            @Override public void onReceivedError(WebView v,WebResourceRequest req,android.webkit.WebResourceError err){if(!trusted&&req.isForMainFrame())sourceStatus.setText("Lỗi mở trang: "+err.getDescription());}
            @Override public void onReceivedSslError(WebView v,android.webkit.SslErrorHandler handler,android.net.http.SslError e){handler.cancel();}
        });
        // Trusted WebView only receives appassets through interception. Allow its
        // HTTPS origin request through the interceptor; all other requests blocked.
        if(trusted)s.setBlockNetworkLoads(false);
    }
    private WebResourceResponse blockedResponse(){return new WebResourceResponse("text/plain","UTF-8",403,"Forbidden",Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));}
    private static String origin(String raw)throws Exception{
        URI u=new URI(raw.trim());
        if(!"https".equalsIgnoreCase(u.getScheme())||u.getHost()==null||u.getUserInfo()!=null)throw new IOException("Chỉ hỗ trợ địa chỉ HTTPS hợp lệ.");
        String host=u.getHost().toLowerCase(Locale.ROOT);
        return "https://"+host+(u.getPort()!=-1&&u.getPort()!=443?":"+u.getPort():"");
    }
    private void loadSource(String url,boolean show)throws Exception{
        String o=origin(url);
        if(!rightsConfirmed||!o.equals(allowedOrigin))throw new IOException("Hãy mở dự án và xác nhận quyền nguồn trước.");
        source.loadUrl(url.trim());if(show)showSource();
    }
    private void reply(String id,Object result,String error){
        runOnUiThread(()->{if(isFinishing()||app==null)return;
            String json=result==null?"null":result instanceof String?JSONObject.quote((String)result):String.valueOf(result);
            String script="window.nativeReply("+JSONObject.quote(id)+","+json+","+(error==null?"null":JSONObject.quote(error))+")";
            app.evaluateJavascript(script,null);
        });
    }
    public final class Bridge{
        @JavascriptInterface public void request(String id,String action,String raw){
            if(id==null||id.length()>30||raw==null||raw.length()>800_000){reply(id==null?"":id,null,"Yêu cầu không hợp lệ");return;}
            try{
                JSONObject args=new JSONObject(raw);
                switch(action){
                    case "authorize": {String o=origin(args.getString("url"));allowedOrigin=o;rightsConfirmed=args.optBoolean("accepted");reply(id,true,null);return;}
                    case "openSource": runOnUiThread(()->{try{loadSource(args.getString("url"),true);reply(id,true,null);}catch(Exception e){reply(id,null,e.getMessage());}});return;
                    case "showSource": runOnUiThread(()->{if(!rightsConfirmed){reply(id,null,"Xác nhận quyền nguồn trước.");return;}showSource();reply(id,true,null);});return;
                    case "sourceUrl": runOnUiThread(()->reply(id,source.getUrl(),null));return;
                    case "scan": case "advance": runOnUiThread(()->executeSource(id,action,args));return;
                    case "stayAwake": runOnUiThread(()->{if(args.optBoolean("enabled"))getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);reply(id,true,null);});return;
                    case "fetch": worker.execute(()->{try{reply(id,fetchHtml(args.getString("url")),null);}catch(Exception e){reply(id,null,e.getMessage());}});return;
                    case "exportStart": case "exportChunk": case "exportFinish": case "exportCancel": worker.execute(()->{try{reply(id,exportAction(action,args),null);}catch(Exception e){reply(id,null,e.getMessage());}});return;
                    default: reply(id,null,"Thao tác không được hỗ trợ");
                }
            }catch(Exception e){reply(id,null,e.getMessage());}
        }
    }
    private void executeSource(String id,String action,JSONObject args){
        try{
            if(!rightsConfirmed||source.getUrl()==null||!origin(source.getUrl()).equals(allowedOrigin))throw new IOException("Hãy mở đúng tab nguồn trước.");
            String invocation=action.equals("scan")?"scanSource("+args.getJSONObject("config").toString()+")":"advanceSource("+JSONObject.quote(args.optString("selector"))+","+args.optInt("current")+")";
            String script="(function(){try{"+scanner.replace("if(typeof module!=='undefined')module.exports={scanSource,advanceSource};","")+";return JSON.stringify({ok:true,value:"+invocation+"})}catch(e){return JSON.stringify({ok:false,error:String(e.message||e)})}})()";
            source.evaluateJavascript(script,value->{try{Object decoded=new org.json.JSONTokener(value).nextValue();JSONObject out=new JSONObject(String.valueOf(decoded));if(!out.optBoolean("ok"))reply(id,null,out.optString("error"));else reply(id,out.opt("value"),null);}catch(Exception e){reply(id,null,"Không đọc được phản hồi trang nguồn.");}});
        }catch(Exception e){reply(id,null,e.getMessage());}
    }
    private static byte[] readLimited(InputStream in,int max)throws IOException{
        ByteArrayOutputStream out=new ByteArrayOutputStream();byte[] buf=new byte[16384];int n,total=0;
        while((n=in.read(buf))!=-1){total+=n;if(total>max)throw new IOException("Trang vượt giới hạn kích thước.");out.write(buf,0,n);}return out.toByteArray();
    }
    private JSONObject fetchHtml(String start)throws Exception{
        if(!rightsConfirmed||!origin(start).equals(allowedOrigin))throw new IOException("Nguồn chưa được cấp quyền.");
        String original=allowedOrigin,current=start;
        for(int redirect=0;redirect<=4;redirect++){
            if(!origin(current).equals(original))throw new IOException("Trang chuyển sang nguồn khác.");
            HttpURLConnection c=(HttpURLConnection)new URL(current).openConnection();
            c.setRequestMethod("GET");c.setConnectTimeout(15000);c.setReadTimeout(25000);c.setInstanceFollowRedirects(false);
            c.setRequestProperty("Accept","text/html,application/xhtml+xml");c.setRequestProperty("User-Agent","TruyenExportMobile/1.0 (local document export)");
            try{
                int status=c.getResponseCode();String loc=c.getHeaderField("Location");
                if(status>=300&&status<400&&loc!=null){current=new URL(new URL(current),loc).toString();continue;}
                JSONObject o=new JSONObject();o.put("status",status);o.put("url",current);o.put("retryAfter",c.getHeaderField("Retry-After")==null?"":c.getHeaderField("Retry-After"));
                if(status>=200&&status<300){String type=c.getContentType();String charset="UTF-8";if(type!=null){java.util.regex.Matcher m=java.util.regex.Pattern.compile("charset\\s*=\\s*[\"']?([^;\"'\\s]+)",java.util.regex.Pattern.CASE_INSENSITIVE).matcher(type);if(m.find())charset=m.group(1);}
                    try(InputStream in=c.getInputStream()){byte[] data=readLimited(in,MAX_HTML);try{o.put("html",new String(data,java.nio.charset.Charset.forName(charset)));}catch(Exception ex){o.put("html",new String(data,StandardCharsets.UTF_8));}}
                }else o.put("html","");
                return o;
            }finally{c.disconnect();}
        }
        throw new IOException("Quá nhiều chuyển hướng.");
    }
    private static final class ExportJob{File file;String name,mime;long count;ExportJob(File f,String n,String m){file=f;name=n;mime=m;}}
    private String mimeFor(String name){String n=name.toLowerCase(Locale.ROOT);if(n.endsWith(".epub"))return "application/epub+zip";if(n.endsWith(".docx"))return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";if(n.endsWith(".txt"))return "text/plain";if(n.endsWith(".json"))return "application/json";return "application/octet-stream";}
    private Object exportAction(String action,JSONObject a)throws Exception{
        if(action.equals("exportStart")){
            String name=a.getString("name").replaceAll("[\\\\/:*?\"<>|\\x00-\\x1f]","_");if(name.length()>180)name=name.substring(0,180);if(name.isEmpty())name="TruyenExport";
            String token=UUID.randomUUID().toString();File tmp=File.createTempFile("book_",".part",getCacheDir());
            exports.put(token,new ExportJob(tmp,name,mimeFor(name)));return new JSONObject().put("token",token);
        }
        String token=a.getString("token");ExportJob job=exports.get(token);if(job==null)throw new IOException("Không tìm thấy phiên xuất.");
        if(action.equals("exportCancel")){exports.remove(token);job.file.delete();return true;}
        if(action.equals("exportChunk")){
            byte[] data=android.util.Base64.decode(a.getString("data"),android.util.Base64.DEFAULT);
            if(data.length>300*1024||job.count+data.length>MAX_EXPORT)throw new IOException("Tệp quá lớn; hãy chia tập.");
            try(OutputStream out=new FileOutputStream(job.file,true)){out.write(data);}job.count+=data.length;return true;
        }
        if(action.equals("exportFinish")){
            ContentValues v=new ContentValues();v.put(MediaStore.Downloads.DISPLAY_NAME,job.name);v.put(MediaStore.Downloads.MIME_TYPE,job.mime);v.put(MediaStore.Downloads.RELATIVE_PATH,"Download/TruyenExport");v.put(MediaStore.Downloads.IS_PENDING,1);
            Uri uri=getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI,v);if(uri==null)throw new IOException("Không tạo được file Downloads.");
            try(InputStream in=new FileInputStream(job.file);OutputStream out=getContentResolver().openOutputStream(uri,"w")){
                if(out==null)throw new IOException("Không ghi được file");byte[] buf=new byte[65536];int n;while((n=in.read(buf))!=-1)out.write(buf,0,n);
            }catch(Exception e){getContentResolver().delete(uri,null,null);throw e;}
            ContentValues ready=new ContentValues();ready.put(MediaStore.Downloads.IS_PENDING,0);getContentResolver().update(uri,ready,null,null);
            exports.remove(token);job.file.delete();return new JSONObject().put("name",job.name).put("bytes",job.count).put("folder","Download/TruyenExport");
        }
        throw new IOException("Thao tác xuất không hợp lệ.");
    }
    @Override public void onBackPressed(){if(browsing){showApp();return;}super.onBackPressed();}
    @Override protected void onDestroy(){rightsConfirmed=false;worker.shutdownNow();for(ExportJob e:exports.values())e.file.delete();exports.clear();if(source!=null)source.destroy();if(app!=null)app.destroy();super.onDestroy();}
}
