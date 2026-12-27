import numpy as np, cv2, json
CAL=np.float32([[np.sin(np.radians(a))*172,-np.cos(np.radians(a))*172] for a in (-9,81,171,261)])
NUM=[20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5]
R=dict(bull=6.4,outer=16,ti=99,to=109,di=162,do=172)
def field(p):
    x,y=p; r=np.hypot(x,y); n=NUM[int(((np.degrees(np.arctan2(x,-y))+9)%360)//18)]
    if r<=R['bull']: return 'Bull'
    if r<=R['outer']: return '25'
    if r>R['do']: return '0'
    return ('T' if R['ti']<=r<=R['to'] else 'D' if r>=R['di'] else '')+str(n)
def wire(p):
    x,y=p; r=np.hypot(x,y); t=(np.degrees(np.arctan2(x,-y))+9)%18; t=min(t,18-t)
    return min([abs(r-v) for v in R.values()]+([r*np.sin(np.radians(t))] if 16<r<172 else []))
def H(cal): return cv2.getPerspectiveTransform(CAL,np.float32(cal))
def tr(h,p): return cv2.perspectiveTransform(np.float64(p).reshape(-1,1,2),np.float64(h)).reshape(-1,2)
def wires(img,h,A=np.eye(3),col=(255,255,0),th=1):
    M=A@h
    for r in R.values():
        a=np.radians(np.arange(0,361,4)); q=tr(M,np.stack([r*np.cos(a),r*np.sin(a)],1)); cv2.polylines(img,[np.int32(np.round(q*16))],True,col,th,cv2.LINE_AA,4)
    for i in range(20):
        a=np.radians(-99+18*i); q=tr(M,[[16*np.cos(a),16*np.sin(a)],[172*np.cos(a),172*np.sin(a)]]); cv2.polylines(img,[np.int32(np.round(q*16))],False,col,th,cv2.LINE_AA,4)
