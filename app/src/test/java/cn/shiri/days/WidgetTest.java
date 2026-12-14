package cn.shiri.days;
import org.junit.*;
import org.junit.runner.RunWith;
import org.robolectric.*;
import org.robolectric.annotation.Config;
import static org.junit.Assert.*;
import android.widget.*;
import android.view.*;
import android.content.*;
import android.appwidget.*;
import java.time.LocalDate;
import org.json.*;

@RunWith(RobolectricTestRunner.class)
@Config(sdk={34,35})
public class WidgetTest{
    @Test public void widgets() throws Exception {
        Context c=RuntimeEnvironment.getApplication();
        System.out.println(c.getPackageName());
        Intent query=new Intent(AppWidgetManager.ACTION_APPWIDGET_UPDATE).setPackage(c.getPackageName());
        assertEquals(2,c.getPackageManager().queryBroadcastReceivers(query,0).size());
        JSONObject data=new JSONObject().put("first",LocalDate.now().plusDays(5).toString()).put("name","测试纪念日").put("cover",0);
        assertEquals("还有 5 天",DayWidget.lines(data)[0]);
        for(boolean small:new boolean[]{true,false}){
            int id=small?R.id.small_root:R.id.picture;
            FrameLayout parent=new FrameLayout(c);
            assertNotNull(DayWidget.preview(c,small).apply(c,parent).findViewById(id));
            View child=DayWidget.views(c,data,small,300,140).apply(c,parent);
            assertNotNull(child.findViewById(id));
            if(small)assertEquals("还有 5 天",((TextView)child.findViewById(R.id.count)).getText());
            else assertNotNull(((ImageView)child.findViewById(id)).getDrawable());
        }
        data.put("first",LocalDate.now().minusDays(2).toString());
        assertEquals("已经 2 天",DayWidget.lines(data)[0]);
        data.put("inclusive",true);
        assertEquals("第 3 天",DayWidget.lines(data)[0]);
        AppWidgetManager m=AppWidgetManager.getInstance(c);
        org.robolectric.shadows.ShadowAppWidgetManager manager=Shadows.shadowOf(m);
        assertEquals("manual",WidgetPin.request(c,true));
        for(boolean small:new boolean[]{true,false}){
            ComponentName name=WidgetPin.component(c,small);
            android.content.pm.ActivityInfo info=c.getPackageManager().getReceiverInfo(name,android.content.pm.PackageManager.GET_META_DATA);
            int meta=info.metaData.getInt(AppWidgetManager.META_DATA_APPWIDGET_PROVIDER);
            assertTrue(info.enabled && info.exported);
            assertEquals(small?R.xml.small_widget:R.xml.widget,meta);
            android.content.res.XmlResourceParser xml=c.getResources().getXml(meta);
            while(xml.next()!=org.xmlpull.v1.XmlPullParser.START_TAG){}
            assertEquals("appwidget-provider",xml.getName());
            String ns="http://schemas.android.com/apk/res/android";
            assertEquals(small?2:4,xml.getAttributeIntValue(ns,"targetCellWidth",0));
            assertEquals(small?R.layout.small:R.layout.widget,xml.getAttributeResourceValue(ns,"initialLayout",0));
            xml.close();
            AppWidgetProviderInfo pi=new AppWidgetProviderInfo();pi.provider=name;
            manager.addInstalledProvider(pi);
            manager.addInstalledProvidersForProfile(android.os.Process.myUserHandle(),pi);
        }
        manager.setRequestPinAppWidgetSupported(true);
        assertEquals("waiting",WidgetPin.request(c,true));
        assertEquals("waiting",WidgetPin.request(c,false));
        JSONObject r=new JSONObject(WidgetPin.status(c));
        System.out.println(r);
        assertTrue(r.getBoolean("small") && r.getBoolean("wide"));
        assertEquals(1,r.getInt("smallCount"));
        assertEquals(1,r.getInt("wideCount"));
        WidgetPin.rescan(c);
        assertEquals(1,m.getAppWidgetIds(WidgetPin.component(c,true)).length);
        assertEquals(1,m.getAppWidgetIds(WidgetPin.component(c,false)).length);
    }
}
