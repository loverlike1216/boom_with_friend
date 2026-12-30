package io.boomwithfriend.game;
import android.app.Activity;
import android.os.Bundle;
import android.webkit.*;
import android.view.*;
import java.io.*;

public class Main extends Activity {
    private WebView web;
    public void onCreate(Bundle saved){
        super.onCreate(saved);
        web=new WebView(this);
        setContentView(web);
        web.setOnApplyWindowInsetsListener((v,i)->{
            v.setPadding(i.getSystemWindowInsetLeft(),i.getSystemWindowInsetTop(),i.getSystemWindowInsetRight(),i.getSystemWindowInsetBottom());return i.consumeSystemWindowInsets();
        });
        WebSettings settings=web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient(){
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req){return !"http://boom.localhost/index.html".equals(req.getUrl().toString());}
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest req){
                if(!"boom.localhost".equals(req.getUrl().getHost())) return null;
                String path=req.getUrl().getPath().substring(1);
                String mime=path.endsWith(".js")?"application/javascript":path.endsWith(".css")?"text/css":path.endsWith(".svg")?"image/svg+xml":"text/html";
                try{
                    if(!path.contains("..")) return new WebResourceResponse(mime,"utf-8",getAssets().open(path));
                }catch(IOException ignore){}
                return new WebResourceResponse("text/plain","utf-8",null);
            }
        });
        web.loadUrl("http://boom.localhost/index.html");
    }
    public void onPause(){web.onPause(); super.onPause();}
    public void onResume(){super.onResume(); web.onResume();}
    public void onBackPressed(){moveTaskToBack(true);}
}
