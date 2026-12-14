package cn.shiri.days;
import android.app.*;
import android.appwidget.*;
import android.content.*;
import android.graphics.*;
import android.os.Bundle;
import android.text.*;
import android.util.*;
import android.widget.RemoteViews;
import java.io.InputStream;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import org.json.*;

public final class DayWidget extends AppWidgetProvider {
    @Override public void onUpdate(Context c,AppWidgetManager m,int[] ids){update(c,m,ids,false);}
    @Override public void onAppWidgetOptionsChanged(Context c,AppWidgetManager m,int id,Bundle options){update(c,m,new int[]{id},false);}
    static void refresh(Context c){
        AppWidgetManager m=AppWidgetManager.getInstance(c);
        for(boolean small:new boolean[]{true,false}){
            update(c,m,m.getAppWidgetIds(WidgetPin.component(c,small)),small);
        }
    }
    static RemoteViews preview(Context c,boolean small){
        return new RemoteViews(c.getPackageName(),small?R.layout.small:R.layout.widget);
    }
    static void update(Context c,AppWidgetManager m,int[] ids,boolean small){
        if(ids==null)return;
        for(int id:ids){
            try{
                JSONObject e=new JSONObject(Clock.data(c).getString("card","{}"));
                Bundle opts=m.getAppWidgetOptions(id);
                int w=Math.max(155,opts.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH,310));
                int h=Math.max(70,opts.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT,142));
                m.updateAppWidget(id,views(c,e,small,w,h));
            }catch(Exception ex){
                Log.w("Shiri","Using compact widget fallback",ex);
                try{m.updateAppWidget(id,views(c,new JSONObject(Clock.data(c).getString("card","{}")),true,120,110));}
                catch(Exception failed){Log.w("Shiri","Widget unavailable",failed);}
            }
        }
    }
    static RemoteViews views(Context c,JSONObject e,boolean small,int w,int h)throws Exception{
        RemoteViews rv=preview(c,small);
        String[] lines=lines(e);
        int target=small?R.id.small_root:R.id.picture;
        if(small){
            rv.setTextViewText(R.id.heading,e.optString("name","拾日"));
            rv.setTextViewText(R.id.count,lines[0]);
            rv.setTextViewText(R.id.stamp,lines[1]);
        }else rv.setImageViewBitmap(target,draw(c,e,w,h));
        rv.setContentDescription(target,e.optString("name","拾日")+" "+lines[0]+" "+lines[1]);
        Intent i=new Intent(c,Main.class).setAction(Main.WIDGET).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP);
        rv.setOnClickPendingIntent(target,PendingIntent.getActivity(c,5,i,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT));
        return rv;
    }
    static String[] lines(JSONObject e)throws Exception{
        String day=e.optString("first","");
        String label="点击添加纪念日";
        if(day.length()>0){
            JSONArray dates=e.optJSONArray("dates");
            LocalDate now=LocalDate.now();
            for(int j=0;dates!=null&&j<dates.length();j++){
                String s=dates.getString(j);
                if(s.compareTo(now.toString())>=0){day=s;break;}
            }
            long n=ChronoUnit.DAYS.between(now,LocalDate.parse(day));
            boolean inc=e.optBoolean("inclusive")&&n<=0;
            label=n==0&&!inc?"就是今天":(n>0?"还有 ":inc?"第 ":"已经 ")+(Math.abs(n)+(inc?1:0))+" 天";
        }
        return new String[]{label,day.replace('-','.')};
    }
    static Bitmap draw(Context c,JSONObject e,int width,int height)throws Exception{
        float ratio=Math.min(4f,Math.max(1.1f,width/(float)height));
        int w=608,h=(int)(w/ratio);
        Bitmap image=Bitmap.createBitmap(w,h,Bitmap.Config.ARGB_8888);
        Canvas canvas=new Canvas(image);
        Paint paint=new Paint(Paint.ANTI_ALIAS_FLAG|Paint.FILTER_BITMAP_FLAG);
        String photo=e.optString("photo");
        Bitmap bg;
        if(photo.startsWith("data:image/jpeg;base64,")){
            byte[] bytes=Base64.decode(photo.substring(photo.indexOf(',')+1),Base64.DEFAULT);
            bg=BitmapFactory.decodeByteArray(bytes,0,bytes.length);
        }else try(InputStream in=c.getAssets().open(e.optInt("cover",0)+".webp")){bg=BitmapFactory.decodeStream(in);}
        float scale=Math.max(w/(float)bg.getWidth(),h/(float)bg.getHeight());
        Matrix matrix=new Matrix();matrix.setScale(scale,scale);
        matrix.postTranslate((w-bg.getWidth()*scale)*.72f,(h-bg.getHeight()*scale)*.52f);
        BitmapShader art=new BitmapShader(bg,Shader.TileMode.CLAMP,Shader.TileMode.CLAMP);
        art.setLocalMatrix(matrix);paint.setShader(art);
        float rad=Math.min(55,h*.17f);
        canvas.drawRoundRect(0,0,w,h,rad,rad,paint);
        paint.setShader(new LinearGradient(0,0,w*.85f,0,photo.isEmpty()?0x65fff4de:0xfafff3df,0x00fff5eb,Shader.TileMode.CLAMP));
        canvas.drawRoundRect(0,0,w,h,rad,rad,paint);
        TextPaint text=new TextPaint(Paint.ANTI_ALIAS_FLAG);
        text.setColor(0xff49332c);text.setTypeface(Typeface.DEFAULT_BOLD);
        float size=Math.min(h*.128f,52),x=w*.063f;
        text.setTextSize(size);
        canvas.drawText(TextUtils.ellipsize(e.optString("name","拾日"),text,w*.57f,TextUtils.TruncateAt.END).toString(),x,h*.285f,text);
        String[] lines=lines(e);
        String label=lines[0],day=lines[1];
        text.setTextSize(size*1.65f);
        if(text.measureText(label)>w*.57f)text.setTextSize(text.getTextSize()*w*.57f/text.measureText(label));
        canvas.drawText(label,x,h*.61f,text);
        text.setTypeface(Typeface.DEFAULT);text.setTextSize(size*.78f);text.setColor(0xff795749);
        canvas.drawText(day.replace('-','.'),x,h*.843f,text);
        return image;
    }
}
