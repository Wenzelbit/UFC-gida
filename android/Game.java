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
    private static final int PORT=39472, VERSION=0x47494415, ARENAS=26;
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
        foreground=false;stopSearch();
        if(motor!=null)motor.cancel();
        web.evaluateJavascript("window.Mobile && Mobile.suspend()",null);
        web.onPause();super.onPause();
    }
    @Override protected void onResume(){super.onResume();foreground=true;web.onResume();immerse();}
    private synchronized void stopLink(){
        stopSearch();Link old=active;active=null;
        if(old!=null)old.close();
    }
    @Override protected void onDestroy(){stopLink();web.destroy();super.onDestroy();}
    // Discovery is separate from authentication. Never advertise the PIN.
    private volatile DatagramSocket discovery;
    private static final int FIND=39473;
    private static final String QUERY="GIDA13?";
    private static final java.nio.charset.Charset UTF=java.nio.charset.StandardCharsets.UTF_8;
    private volatile String title="";
    private synchronized void stopSearch(){
        DatagramSocket old=discovery;discovery=null;
        if(old!=null)old.close();
    }
    private synchronized void discover(Link host){
        stopSearch();
        try{
            DatagramSocket sock=new DatagramSocket(host==null?0:FIND);
            discovery=sock;
            new Thread(()->{
                try{
                    sock.setBroadcast(true);sock.setSoTimeout(750);
                    long next=0;
                    while(discovery==sock && (host==null || active==host&&!host.closed&&host.peer==null)){
                        if(host==null && android.os.SystemClock.elapsedRealtime()>=next){
                            next=android.os.SystemClock.elapsedRealtime()+2200;
                            byte[] buf=QUERY.getBytes(UTF);
                            for(NetworkInterface nic:Collections.list(NetworkInterface.getNetworkInterfaces()))
                                for(InterfaceAddress iface:nic.getInterfaceAddresses()){
                                    InetAddress dest=iface.getBroadcast();
                                    if(dest!=null && local(iface.getAddress()))
                                        try{sock.send(new DatagramPacket(buf,buf.length,dest,FIND));}catch(IOException ignored){}
                                }
                        }
                        DatagramPacket d=new DatagramPacket(new byte[1200],1200);
                        try{sock.receive(d);}catch(SocketTimeoutException timeout){continue;}
                        if(!local(d.getAddress()))continue;
                        String value=new String(d.getData(),0,d.getLength(),UTF);
                        if(host!=null){
                            if(!QUERY.equals(value))continue;
                            byte[] reply=new org.json.JSONObject().put("game",13).put("type","phones")
                                .put("name",title).put("arena",host.arena).toString().getBytes(UTF);
                            sock.send(new DatagramPacket(reply,reply.length,d.getAddress(),d.getPort()));
                        }else if(d.getPort()==FIND && value.startsWith("{")){
                            try{
                                org.json.JSONObject item=new org.json.JSONObject(value);
                                if(item.optInt("game")!=13)continue;
                                // Copy only scalar fields. WebView receives a quoted JSON string.
                                String data=new org.json.JSONObject().put("ip",d.getAddress().getHostAddress())
                                    .put("type",item.optString("type")).put("name",item.optString("name"))
                                    .put("code",item.optString("code","")).put("port",item.optInt("port")).put("arena",item.optInt("arena",-1)).toString();
                                runOnUiThread(()->{
                                    if(discovery==sock)web.evaluateJavascript("Mobile.found("+org.json.JSONObject.quote(data)+")",null);
                                });
                            }catch(org.json.JSONException ignored){}
                        }
                    }
                }catch(Exception ignored){}finally{sock.close();}
            },"GidaDiscovery").start();
        }catch(IOException ignored){} // Manual IP entry remains available.
    }
    public final class Bridge {
        @JavascriptInterface public void search(){if(active==null)discover(null);}
        @JavascriptInterface public void room(String name){title=name.substring(0,Math.min(name.length(),32));}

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
                if(port<1||port>65535||!page.matches("((cup|lan)(:[0-9]{6})?|leaders)"))return false;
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
                    if(active==this)discover(this);
                    event("listening","");
                    peer=listener.accept();listener.close();if(active==this)stopSearch();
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
                int other,seed,stage,proposal;
                if(server){
                    if(in.readInt()!=VERSION||in.readInt()!=pin)throw new IOException();
                    other=in.readInt();proposal=in.readInt();
                    if(proposal<0||proposal>=ARENAS)throw new IOException();
                    SecureRandom random=new SecureRandom();
                    stage=random.nextBoolean()?arena:proposal;seed=random.nextInt();
                    out.writeInt(VERSION);out.writeInt(fighter);out.writeInt(stage);out.writeInt(seed);out.writeInt(arena);
                }else{
                    out.writeInt(VERSION);out.writeInt(pin);out.writeInt(fighter);out.writeInt(arena);
                    if(in.readInt()!=VERSION)throw new IOException();
                    other=in.readInt();stage=in.readInt();seed=in.readInt();proposal=in.readInt();
                }
                if(other<0||other>=count||stage<0||stage>=ARENAS||proposal<0||proposal>=ARENAS||(stage!=arena&&stage!=proposal))throw new IOException();

                event("begin",(server?0:1)+","+other+","+stage+","+seed+","+proposal);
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
