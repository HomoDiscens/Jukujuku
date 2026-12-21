import struct,os,glob
def read_shp(path):
    d=open(path,'rb').read();out=[];p=100
    while p<len(d):
        rn,cl=struct.unpack('>ii',d[p:p+8]);rec=d[p+8:p+8+cl*2];p+=8+cl*2
        st=struct.unpack('<i',rec[:4])[0]
        if st==0: out.append(None);continue
        if st in(1,11,21): out.append(('pt',struct.unpack('<dd',rec[4:20])));continue
        if st in(3,5,13,15,23,25):
            np_,npt=struct.unpack('<ii',rec[36:44]);parts=list(struct.unpack('<%di'%np_,rec[44:44+4*np_]))
            o=44+4*np_;pts=[struct.unpack('<dd',rec[o+16*i:o+16*i+16]) for i in range(npt)]
            rings=[pts[parts[i]:(parts[i+1] if i+1<np_ else npt)] for i in range(np_)]
            out.append(('poly' if st in(5,15,25) else 'line',rings))
        else: out.append(('?',st))
    return out
def read_dbf(path,enc=None):
    d=open(path,'rb').read();n,hl,rl=struct.unpack('<IHH',d[4:12]);fields=[];p=32
    while d[p]!=0x0D:
        name=d[p:p+11].split(b'\0')[0].decode('ascii','replace');t=chr(d[p+11]);ln=d[p+16];fields.append((name,t,ln));p+=32
    rows=[]
    for i in range(n):
        r=d[hl+i*rl:hl+(i+1)*rl];o=1;row={}
        for name,t,ln in fields:
            raw=r[o:o+ln];o+=ln
            for e in ([enc] if enc else ['utf-8','cp932']):
                try: v=raw.decode(e).strip();break
                except: v=raw.decode('cp932','replace').strip()
            row[name]=v
        rows.append(row)
    return fields,rows
