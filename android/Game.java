package ru.gida.fight;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.Vibrator;
import android.os.VibrationEffect;
import android.view.View;
import android.webkit.*;
import java.net.*;
import java.io.*;
import java.security.SecureRandom;
import java.util.*;
import java.util.concurrent.*;

public final class Game extends Activity {
    private WebView web;
    private volatile Link active;
    private static final String HOME="file:///android_asset/index.html";
    private static final int PORT=39472, VERSION=0x47494401;
    private static boolean local(InetAddress ip) {
        return ip instanceof Inet4Address && ip.isSiteLocalAddress();
    }
    private static InetAddress address(String host) throws IOException {
        if(!host.matches("[0-9]{1,3}([.][0-9]{1,3}){3}"))throw new IOException();
        InetAddress ip=InetAddress.getByName(host);
        if(!local(ip))throw new IOException();
        return ip;
    }
    private void immerse(){
        getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN |
            View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE |
            View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }
    @Override public void onWindowFocusChanged(boolean focused){
        super.onWindowFocusChanged(focused);
        if(focused)immerse();
    }
    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        motor=(Vibrator)getSystemService(VIBRATOR_SERVICE);
        web=new WebView(this);
        setContentView(web);
        WebSettings settings=web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setBlockNetworkLoads(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r){return true;}
        });
        web.addJavascriptInterface(new Bridge(),"Gida");
        web.loadUrl(HOME);
    }
    @Override public void onBackPressed(){
        web.evaluateJavascript("window.Mobile ? Mobile.back() : false",v->{
            if(!"true".equals(v))finish();
        });
    }
    private volatile boolean foreground;
    private Vibrator motor;
    // Alternating silence and pulse durations. Keep every pattern bounded.
    private static final long[][] beats={
        {0,9}, {0,17}, {0,42}, {0,10,26,15}, {0,24,34,65},
        {0,50,45,34,60,106}, {0,12}, {0,18,40,28,40,52}, {0,85,48,25},
        {0,12,22,6}, {0,12,22,22,78,13,22,7}
    };
    private static final int[] levels={80,130,230,156,225,255,90,190,205,185,120};
    // One finite envelope per remote click or heartbeat. No repeating motor timers.
    private static final long[][] waveTimes={
        {5,8,7,17,5,8,7},
        {20,18,18,18,22,26,68,16,18,21,24,28}
    };
    private static final int[][] waveAmps={
        {80,204,82,0,45,103,30},
        {22,42,79,128,81,32,0,30,74,96,55,18}
    };
    private void feedback(int kind){
        if(!foreground || motor==null || !motor.hasVibrator())return;
        if(kind<0){motor.cancel();return;}
        if(kind>=beats.length)return;
        if(kind>=9 && motor.hasAmplitudeControl()){
            int n=kind-9;
            motor.vibrate(VibrationEffect.createWaveform(waveTimes[n],waveAmps[n],-1));
            return;
        }
        long[] times=beats[kind];
        int[] amps=new int[times.length];
        for(int i=1;i<amps.length;i+=2)
            amps[i]=motor.hasAmplitudeControl()?levels[kind]:VibrationEffect.DEFAULT_AMPLITUDE;
        motor.vibrate(VibrationEffect.createWaveform(times,amps,-1));
    }
    @Override protected void onPause(){
        foreground=false;
        if(motor!=null)motor.cancel();
        web.evaluateJavascript("window.Mobile && Mobile.suspend()",null);
        web.onPause();super.onPause();
    }
    @Override protected void onResume(){super.onResume();foreground=true;web.onResume();immerse();}
    private synchronized void stopLink(){
        Link old=active;active=null;
        if(old!=null)old.close();
    }
    @Override protected void onDestroy(){stopLink();web.destroy();super.onDestroy();}
    public final class Bridge {
        @JavascriptInterface public void pulse(int kind){
            runOnUiThread(()->feedback(kind));
        }
        @JavascriptInterface public String ips(){
            List<String> list=new ArrayList<>();
            try{
                for(NetworkInterface n:Collections.list(NetworkInterface.getNetworkInterfaces()))
                    if(n.isUp())for(InetAddress ip:Collections.list(n.getInetAddresses()))
                        if(local(ip))list.add(ip.getHostAddress());
            }catch(IOException ignored){}
            return android.text.TextUtils.join(" • ",list);
        }
        // The PC server runs in the system browser, never in the privileged WebView.
        @JavascriptInterface public boolean browser(String host,int port,String page){
            try{
                if(port<1||port>65535||!page.matches("cup|lan|leaders"))return false;
                String url="http://"+address(host).getHostAddress()+":"+port+"/#"+page;
                startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(url)));return true;
            }catch(Exception e){return false;}
        }
        @JavascriptInterface public void start(String host,int pin,int fighter,int arena,int count){
            stopLink();
            Link l=new Link(host,pin,fighter,arena,count);
            active=l;new Thread(l).start();
        }
        @JavascriptInterface public void send(int packed){
            Link l=active;
            if(l!=null&&!l.queue.offer(packed))l.close();
        }
        @JavascriptInterface public void stop(){stopLink();}
    }
    // A single guest can send only a 14-bit control mask. The host returns
    // both masks for every simulation tick. No executable data crosses the LAN.
    final class Link implements Runnable {
        final String host;
        final int pin,fighter,arena,count;
        final boolean server;
        final BlockingQueue<Integer> queue=new ArrayBlockingQueue<>(180);
        volatile Socket peer;
        volatile ServerSocket listener;
        volatile boolean closed;
        Link(String h,int p,int f,int a,int n){
            host=h;pin=p;fighter=f;arena=a;count=n;server=h.isEmpty();
        }
        void event(String name,String numbers){
            runOnUiThread(()->{
                if(active==this)web.evaluateJavascript("Mobile."+name+"("+numbers+")",null);
            });
        }
        void close(){
            closed=true;queue.offer(-1);
            try{if(listener!=null)listener.close();}catch(IOException ignored){}
            try{if(peer!=null)peer.close();}catch(IOException ignored){}
        }
        void write(DataOutputStream out){
            try{
                while(!closed){
                    Integer v=queue.poll(2,TimeUnit.SECONDS);
                    if(v!=null&&v==-1)return;
                    out.writeInt(v==null?-2:v);
                }
            }catch(Exception e){close();}
        }
        public void run(){

            try{
                if(server){
                    listener=new ServerSocket();listener.setReuseAddress(true);
                    listener.bind(new InetSocketAddress(PORT),1);listener.setSoTimeout(120000);
                    if(closed)return;
                    event("listening","");
                    peer=listener.accept();listener.close();
                    if(!local(peer.getInetAddress()))throw new IOException();
                }else{
                    peer=new Socket();
                    if(closed)return;
                    peer.connect(new InetSocketAddress(address(host),PORT),6000);
                }
                if(closed)return;
                peer.setTcpNoDelay(true);peer.setSoTimeout(9000);
                DataInputStream in=new DataInputStream(new BufferedInputStream(peer.getInputStream()));
                DataOutputStream out=new DataOutputStream(peer.getOutputStream());
                int other,seed,stage;
                if(server){
                    if(in.readInt()!=VERSION||in.readInt()!=pin)throw new IOException();
                    other=in.readInt();stage=arena;seed=new SecureRandom().nextInt();
                    out.writeInt(VERSION);out.writeInt(fighter);out.writeInt(stage);out.writeInt(seed);
                }else{
                    out.writeInt(VERSION);out.writeInt(pin);out.writeInt(fighter);
                    if(in.readInt()!=VERSION)throw new IOException();
                    other=in.readInt();stage=in.readInt();seed=in.readInt();
                }
                if(other<0||other>=count||stage<0||stage>=8)throw new IOException();

                event("begin",(server?0:1)+","+other+","+stage+","+seed);
                new Thread(()->write(out)).start();
                while(!closed){
                    int v=in.readInt();
                    if(v==-2)continue;
                    if(v<0||v>(server?16383:268435455))throw new IOException();
                    event("receive",Integer.toString(v));
                }
            }catch(Exception ignored){
            }finally{
                close();event("lost","");
            }
        }
    }
}
