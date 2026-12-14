package cn.shiri.days;
import android.appwidget.AppWidgetProvider;
import android.appwidget.AppWidgetManager;
import android.content.Context;
import android.os.Bundle;

public final class SmallWidget extends AppWidgetProvider {
    @Override public void onUpdate(Context c,AppWidgetManager m,int[] ids){DayWidget.update(c,m,ids,true);}
    @Override public void onAppWidgetOptionsChanged(Context c,AppWidgetManager m,int id,Bundle opts){DayWidget.update(c,m,new int[]{id},true);}
}
