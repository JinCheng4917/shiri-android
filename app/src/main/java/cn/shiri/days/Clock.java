package cn.shiri.days;
import android.app.*;
import android.content.*;
import android.util.Log;
import java.time.*;
import org.json.*;

public final class Clock extends BroadcastReceiver {
    static final String CHANNEL="anniversaries";
    static SharedPreferences data(Context c){return c.getSharedPreferences("schedule",0);}
    static void channel(Context c){
        c.getSystemService(NotificationManager.class).createNotificationChannel(new NotificationChannel(CHANNEL,"纪念日提醒",NotificationManager.IMPORTANCE_DEFAULT));
    }
    static synchronized void store(Context c,String card,String plans){
        data(c).edit().putString("card",card).putString("plans",plans).apply();
        process(c);
    }
    static synchronized void process(Context c){
        try{
            long now=System.currentTimeMillis();
            ZoneId zone=ZoneId.systemDefault();
            long next=LocalDate.now().plusDays(1).atStartOfDay(zone).toInstant().toEpochMilli()+2000;
            JSONArray queue=new JSONArray(data(c).getString("plans","[]"));
            int done=0;
            for(;done<queue.length();done++){
                JSONObject item=queue.getJSONObject(done);
                long when=LocalDateTime.parse(item.getString("date")).atZone(zone).toInstant().toEpochMilli();
                if(when>now){next=Math.min(next,when);break;}
                if(now-when<6*3600000L)notifyDay(c,item);
            }
            if(done>0){
                JSONArray rest=new JSONArray();
                for(int i=done;i<queue.length();i++)rest.put(queue.get(i));
                data(c).edit().putString("plans",rest.toString()).apply();
            }
            AlarmManager am=c.getSystemService(AlarmManager.class);
            PendingIntent alarm=PendingIntent.getBroadcast(c,12,new Intent(c,Clock.class),PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,next,alarm);
        }catch(Exception e){Log.e("Shiri","alarm",e);}
        DayWidget.refresh(c);
    }
    static void notifyDay(Context c,JSONObject item){
        channel(c);
        NotificationManager nm=c.getSystemService(NotificationManager.class);
        if(!nm.areNotificationsEnabled())return;
        PendingIntent open=PendingIntent.getActivity(c,0,new Intent(c,Main.class),PendingIntent.FLAG_IMMUTABLE);
        Notification n=new Notification.Builder(c,CHANNEL).setSmallIcon(R.drawable.mark).setContentTitle(item.optString("title"))
            .setContentText(item.optString("body")).setContentIntent(open).setAutoCancel(true).setVisibility(Notification.VISIBILITY_PRIVATE).build();
        try{nm.notify(item.toString().hashCode(),n);}catch(SecurityException ignored){}
    }
    public void onReceive(Context c,Intent intent){
        PendingResult pending=goAsync();
        new Thread(()->{try{process(c);}finally{pending.finish();}}).start();
    }
}
