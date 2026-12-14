package cn.shiri.days;
import android.app.*;
import android.appwidget.*;
import android.content.*;
import android.content.pm.*;
import android.os.*;
import android.util.Log;
import android.widget.*;
import org.json.JSONObject;

public final class WidgetPin extends BroadcastReceiver {
    static ComponentName component(Context c,boolean small){
        return new ComponentName(c,small?SmallWidget.class:DayWidget.class);
    }
    @Override public void onReceive(Context c,Intent i){
        DayWidget.refresh(c);
        Toast.makeText(c,"桌面已确认添加拾日小组件",Toast.LENGTH_SHORT).show();
    }
    static String status(Context c){
        JSONObject r=new JSONObject();
        try{
            AppWidgetManager m=AppWidgetManager.getInstance(c);
            ComponentName small=component(c,true),wide=component(c,false);
            r.put("smallCount",m.getAppWidgetIds(small).length);
            r.put("wideCount",m.getAppWidgetIds(wide).length);
            r.put("supports",m.isRequestPinAppWidgetSupported());
            boolean s=false,w=false;
            for(AppWidgetProviderInfo info:m.getInstalledProvidersForPackage(c.getPackageName(),android.os.Process.myUserHandle())){
                if(small.equals(info.provider))s=true;
                if(wide.equals(info.provider))w=true;
            }
            r.put("small",s);r.put("wide",w);
            ResolveInfo launcher=c.getPackageManager().resolveActivity(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME),PackageManager.MATCH_DEFAULT_ONLY);
            if(launcher!=null&&launcher.activityInfo!=null)r.put("home",launcher.activityInfo.packageName);
        }catch(Exception err){Log.w("Shiri","Widget status unavailable",err);}
        return r.toString();
    }
    static String request(Context c,boolean small){
        try{
            AppWidgetManager m=AppWidgetManager.getInstance(c);
            if(!m.isRequestPinAppWidgetSupported())return "manual";
            PendingIntent confirmation=PendingIntent.getBroadcast(c,small?41:42,new Intent(c,WidgetPin.class),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
            Bundle extras=new Bundle();
            extras.putParcelable(AppWidgetManager.EXTRA_APPWIDGET_PREVIEW,DayWidget.preview(c,small));
            return m.requestPinAppWidget(component(c,small),extras,confirmation)?"waiting":"declined";
        }catch(RuntimeException ex){Log.w("Shiri","Pin request rejected",ex);return "failed";}
    }
    // Re-announce only unused providers. Never invalidate an existing widget ID.
    static void rescan(Context c){
        PackageManager pm=c.getPackageManager();
        AppWidgetManager m=AppWidgetManager.getInstance(c);
        for(boolean small:new boolean[]{false,true}){
            ComponentName name=component(c,small);
            if(m.getAppWidgetIds(name).length!=0)continue;
            // Both states resolve to enabled. Signal a package change without removing any provider.
            int current=pm.getComponentEnabledSetting(name);
            pm.setComponentEnabledSetting(name,current==PackageManager.COMPONENT_ENABLED_STATE_ENABLED?
                PackageManager.COMPONENT_ENABLED_STATE_DEFAULT:PackageManager.COMPONENT_ENABLED_STATE_ENABLED,
                PackageManager.DONT_KILL_APP);
        }
        DayWidget.refresh(c);
    }
}
