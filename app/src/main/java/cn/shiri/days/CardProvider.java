package cn.shiri.days;
import android.content.*;
import android.database.*;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.*;

public final class CardProvider extends ContentProvider {
    public boolean onCreate(){return true;}
    public String getType(Uri u){return "image/jpeg";}
    private File file(Uri uri){
        String name=uri.getLastPathSegment();
        if(name==null||!name.matches("[a-f0-9-]{36}\\.jpg"))throw new IllegalArgumentException();
        return new File(new File(getContext().getCacheDir(),"cards"),name);
    }
    public ParcelFileDescriptor openFile(Uri uri,String mode)throws FileNotFoundException{
        if(!"r".equals(mode))throw new FileNotFoundException();
        return ParcelFileDescriptor.open(file(uri),ParcelFileDescriptor.MODE_READ_ONLY);
    }
    public Cursor query(Uri u,String[] cols,String s,String[] args,String sort){
        File f=file(u);
        if(cols==null)cols=new String[]{OpenableColumns.DISPLAY_NAME,OpenableColumns.SIZE};
        MatrixCursor c=new MatrixCursor(cols);MatrixCursor.RowBuilder b=c.newRow();
        for(String col:cols){
            if(OpenableColumns.DISPLAY_NAME.equals(col))b.add("拾日纪念卡.jpg");
            else if(OpenableColumns.SIZE.equals(col))b.add(f.length());
            else b.add(null);
        }
        return c;
    }
    public Uri insert(Uri u,ContentValues v){throw new UnsupportedOperationException();}
    public int update(Uri u,ContentValues v,String s,String[] a){throw new UnsupportedOperationException();}
    public int delete(Uri u,String s,String[] a){throw new UnsupportedOperationException();}
}
