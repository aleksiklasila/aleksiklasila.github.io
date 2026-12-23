var $l={LEFT:0,MIDDLE:1,RIGHT:2,ROTATE:0,DOLLY:1,PAN:2},ed={ROTATE:0,PAN:1,DOLLY_PAN:2,DOLLY_ROTATE:3},Ah=0,So=1,oh=2;var vo=1,ch=2,li=3,yi=0,wt=1,di=2,xi=0,Wi=1,wo=2,_o=3,Do=4,hh=5,Fi=100,lh=101,dh=102,fh=103,uh=104,gh=200,ph=201,mh=202,bh=203,xs=204,Ms=205,Ih=206,Eh=207,Ch=208,yh=209,Bh=210,xh=211,Mh=212,Sh=213,vh=214,or=0,cr=1,hr=2,Ki=3,lr=4,dr=5,fr=6,ur=7,gr=0,wh=1,_h=2,Mi=0,Dh=1,Qh=2,Th=3,Rh=4,Fh=5,Uh=6,Nh=7;var Qo=300,$i=301,en=302,pr=303,mr=304,Pa=306,Ss=1e3,Ri=1001,vs=1002,Dt=1003,Ph=1004;var ka=1005;var Zt=1006,br=1007;var Pi=1008;var ei=1009,To=1010,Ro=1011,kn=1012,Ir=1013,ki=1014,ti=1015,Ln=1016,Er=1017,Cr=1018,On=1020,Fo=35902,Uo=35899,No=1021,Po=1022,qt=1023,wn=1026,Gn=1027,yr=1028,Br=1029,ko=1030,xr=1031;var Mr=1033,La=33776,Oa=33777,Ga=33778,Ha=33779,Sr=35840,vr=35841,wr=35842,_r=35843,Dr=36196,Qr=37492,Tr=37496,Rr=37808,Fr=37809,Ur=37810,Nr=37811,Pr=37812,kr=37813,Lr=37814,Or=37815,Gr=37816,Hr=37817,zr=37818,Vr=37819,qr=37820,jr=37821,Wr=36492,Kr=36494,Jr=36495,Yr=36283,Xr=36284,Zr=36285,$r=36286;var oa=2300,ws=2301,Bs=2302,HA=2400,zA=2401,VA=2402;var kh=3200,Lh=3201;var eA=0,Oh=1,Si="",Pt="srgb",Ji="srgb-linear",ca="linear",tt="srgb";var qi=7680;var qA=519,Gh=512,Hh=513,zh=514,Lo=515,Vh=516,qh=517,jh=518,Wh=519,_s=35044,td=35048;var Oo="300 es",Xt=2e3,ha=2001;var Ai=class{addEventListener(e,t){this._listeners===void 0&&(this._listeners={});let i=this._listeners;i[e]===void 0&&(i[e]=[]),i[e].indexOf(t)===-1&&i[e].push(t)}hasEventListener(e,t){let i=this._listeners;return i===void 0?!1:i[e]!==void 0&&i[e].indexOf(t)!==-1}removeEventListener(e,t){let i=this._listeners;if(i===void 0)return;let a=i[e];if(a!==void 0){let s=a.indexOf(t);s!==-1&&a.splice(s,1)}}dispatchEvent(e){let t=this._listeners;if(t===void 0)return;let i=t[e.type];if(i!==void 0){e.target=this;let a=i.slice(0);for(let s=0,r=a.length;s<r;s++)a[s].call(this,e);e.target=null}}},Et=["00","01","02","03","04","05","06","07","08","09","0a","0b","0c","0d","0e","0f","10","11","12","13","14","15","16","17","18","19","1a","1b","1c","1d","1e","1f","20","21","22","23","24","25","26","27","28","29","2a","2b","2c","2d","2e","2f","30","31","32","33","34","35","36","37","38","39","3a","3b","3c","3d","3e","3f","40","41","42","43","44","45","46","47","48","49","4a","4b","4c","4d","4e","4f","50","51","52","53","54","55","56","57","58","59","5a","5b","5c","5d","5e","5f","60","61","62","63","64","65","66","67","68","69","6a","6b","6c","6d","6e","6f","70","71","72","73","74","75","76","77","78","79","7a","7b","7c","7d","7e","7f","80","81","82","83","84","85","86","87","88","89","8a","8b","8c","8d","8e","8f","90","91","92","93","94","95","96","97","98","99","9a","9b","9c","9d","9e","9f","a0","a1","a2","a3","a4","a5","a6","a7","a8","a9","aa","ab","ac","ad","ae","af","b0","b1","b2","b3","b4","b5","b6","b7","b8","b9","ba","bb","bc","bd","be","bf","c0","c1","c2","c3","c4","c5","c6","c7","c8","c9","ca","cb","cc","cd","ce","cf","d0","d1","d2","d3","d4","d5","d6","d7","d8","d9","da","db","dc","dd","de","df","e0","e1","e2","e3","e4","e5","e6","e7","e8","e9","ea","eb","ec","ed","ee","ef","f0","f1","f2","f3","f4","f5","f6","f7","f8","f9","fa","fb","fc","fd","fe","ff"],Mc=1234567,aa=Math.PI/180,_n=180/Math.PI;function ri(){let n=Math.random()*4294967295|0,e=Math.random()*4294967295|0,t=Math.random()*4294967295|0,i=Math.random()*4294967295|0;return(Et[n&255]+Et[n>>8&255]+Et[n>>16&255]+Et[n>>24&255]+"-"+Et[e&255]+Et[e>>8&255]+"-"+Et[e>>16&15|64]+Et[e>>24&255]+"-"+Et[t&63|128]+Et[t>>8&255]+"-"+Et[t>>16&255]+Et[t>>24&255]+Et[i&255]+Et[i>>8&255]+Et[i>>16&255]+Et[i>>24&255]).toLowerCase()}function je(n,e,t){return Math.max(e,Math.min(t,n))}function Go(n,e){return(n%e+e)%e}function id(n,e,t,i,a){return i+(n-e)*(a-i)/(t-e)}function nd(n,e,t){return n!==e?(t-n)/(e-n):0}function sa(n,e,t){return(1-t)*n+t*e}function ad(n,e,t,i){return sa(n,e,1-Math.exp(-t*i))}function sd(n,e=1){return e-Math.abs(Go(n,e*2)-e)}function rd(n,e,t){return n<=e?0:n>=t?1:(n=(n-e)/(t-e),n*n*(3-2*n))}function Ad(n,e,t){return n<=e?0:n>=t?1:(n=(n-e)/(t-e),n*n*n*(n*(n*6-15)+10))}function od(n,e){return n+Math.floor(Math.random()*(e-n+1))}function cd(n,e){return n+Math.random()*(e-n)}function hd(n){return n*(.5-Math.random())}function ld(n){n!==void 0&&(Mc=n);let e=Mc+=1831565813;return e=Math.imul(e^e>>>15,e|1),e^=e+Math.imul(e^e>>>7,e|61),((e^e>>>14)>>>0)/4294967296}function dd(n){return n*aa}function fd(n){return n*_n}function ud(n){return(n&n-1)===0&&n!==0}function gd(n){return Math.pow(2,Math.ceil(Math.log(n)/Math.LN2))}function pd(n){return Math.pow(2,Math.floor(Math.log(n)/Math.LN2))}function md(n,e,t,i,a){let s=Math.cos,r=Math.sin,A=s(t/2),o=r(t/2),c=s((e+i)/2),h=r((e+i)/2),l=s((e-i)/2),m=r((e-i)/2),f=s((i-e)/2),u=r((i-e)/2);switch(a){case"XYX":n.set(A*h,o*l,o*m,A*c);break;case"YZY":n.set(o*m,A*h,o*l,A*c);break;case"ZXZ":n.set(o*l,o*m,A*h,A*c);break;case"XZX":n.set(A*h,o*u,o*f,A*c);break;case"YXY":n.set(o*f,A*h,o*u,A*c);break;case"ZYZ":n.set(o*u,o*f,A*h,A*c);break;default:console.warn("THREE.MathUtils: .setQuaternionFromProperEuler() encountered an unknown order: "+a)}}function Yt(n,e){switch(e.constructor){case Float32Array:return n;case Uint32Array:return n/4294967295;case Uint16Array:return n/65535;case Uint8Array:return n/255;case Int32Array:return Math.max(n/2147483647,-1);case Int16Array:return Math.max(n/32767,-1);case Int8Array:return Math.max(n/127,-1);default:throw new Error("Invalid component type.")}}function et(n,e){switch(e.constructor){case Float32Array:return n;case Uint32Array:return Math.round(n*4294967295);case Uint16Array:return Math.round(n*65535);case Uint8Array:return Math.round(n*255);case Int32Array:return Math.round(n*2147483647);case Int16Array:return Math.round(n*32767);case Int8Array:return Math.round(n*127);default:throw new Error("Invalid component type.")}}var bd={DEG2RAD:aa,RAD2DEG:_n,generateUUID:ri,clamp:je,euclideanModulo:Go,mapLinear:id,inverseLerp:nd,lerp:sa,damp:ad,pingpong:sd,smoothstep:rd,smootherstep:Ad,randInt:od,randFloat:cd,randFloatSpread:hd,seededRandom:ld,degToRad:dd,radToDeg:fd,isPowerOfTwo:ud,ceilPowerOfTwo:gd,floorPowerOfTwo:pd,setQuaternionFromProperEuler:md,normalize:et,denormalize:Yt},Ae=class n{constructor(e=0,t=0){n.prototype.isVector2=!0,this.x=e,this.y=t}get width(){return this.x}set width(e){this.x=e}get height(){return this.y}set height(e){this.y=e}set(e,t){return this.x=e,this.y=t,this}setScalar(e){return this.x=e,this.y=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;default:throw new Error("index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;default:throw new Error("index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y)}copy(e){return this.x=e.x,this.y=e.y,this}add(e){return this.x+=e.x,this.y+=e.y,this}addScalar(e){return this.x+=e,this.y+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this}subScalar(e){return this.x-=e,this.y-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this}multiply(e){return this.x*=e.x,this.y*=e.y,this}multiplyScalar(e){return this.x*=e,this.y*=e,this}divide(e){return this.x/=e.x,this.y/=e.y,this}divideScalar(e){return this.multiplyScalar(1/e)}applyMatrix3(e){let t=this.x,i=this.y,a=e.elements;return this.x=a[0]*t+a[3]*i+a[6],this.y=a[1]*t+a[4]*i+a[7],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this}clamp(e,t){return this.x=je(this.x,e.x,t.x),this.y=je(this.y,e.y,t.y),this}clampScalar(e,t){return this.x=je(this.x,e,t),this.y=je(this.y,e,t),this}clampLength(e,t){let i=this.length();return this.divideScalar(i||1).multiplyScalar(je(i,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this}negate(){return this.x=-this.x,this.y=-this.y,this}dot(e){return this.x*e.x+this.y*e.y}cross(e){return this.x*e.y-this.y*e.x}lengthSq(){return this.x*this.x+this.y*this.y}length(){return Math.sqrt(this.x*this.x+this.y*this.y)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)}normalize(){return this.divideScalar(this.length()||1)}angle(){return Math.atan2(-this.y,-this.x)+Math.PI}angleTo(e){let t=Math.sqrt(this.lengthSq()*e.lengthSq());if(t===0)return Math.PI/2;let i=this.dot(e)/t;return Math.acos(je(i,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){let t=this.x-e.x,i=this.y-e.y;return t*t+i*i}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this}lerpVectors(e,t,i){return this.x=e.x+(t.x-e.x)*i,this.y=e.y+(t.y-e.y)*i,this}equals(e){return e.x===this.x&&e.y===this.y}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this}rotateAround(e,t){let i=Math.cos(t),a=Math.sin(t),s=this.x-e.x,r=this.y-e.y;return this.x=s*i-r*a+e.x,this.y=s*a+r*i+e.y,this}random(){return this.x=Math.random(),this.y=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y}},Bi=class{constructor(e=0,t=0,i=0,a=1){this.isQuaternion=!0,this._x=e,this._y=t,this._z=i,this._w=a}static slerpFlat(e,t,i,a,s,r,A){let o=i[a+0],c=i[a+1],h=i[a+2],l=i[a+3],m=s[r+0],f=s[r+1],u=s[r+2],p=s[r+3];if(A===0){e[t+0]=o,e[t+1]=c,e[t+2]=h,e[t+3]=l;return}if(A===1){e[t+0]=m,e[t+1]=f,e[t+2]=u,e[t+3]=p;return}if(l!==p||o!==m||c!==f||h!==u){let g=1-A,d=o*m+c*f+h*u+l*p,b=d>=0?1:-1,E=1-d*d;if(E>Number.EPSILON){let C=Math.sqrt(E),x=Math.atan2(C,d*b);g=Math.sin(g*x)/C,A=Math.sin(A*x)/C}let I=A*b;if(o=o*g+m*I,c=c*g+f*I,h=h*g+u*I,l=l*g+p*I,g===1-A){let C=1/Math.sqrt(o*o+c*c+h*h+l*l);o*=C,c*=C,h*=C,l*=C}}e[t]=o,e[t+1]=c,e[t+2]=h,e[t+3]=l}static multiplyQuaternionsFlat(e,t,i,a,s,r){let A=i[a],o=i[a+1],c=i[a+2],h=i[a+3],l=s[r],m=s[r+1],f=s[r+2],u=s[r+3];return e[t]=A*u+h*l+o*f-c*m,e[t+1]=o*u+h*m+c*l-A*f,e[t+2]=c*u+h*f+A*m-o*l,e[t+3]=h*u-A*l-o*m-c*f,e}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get w(){return this._w}set w(e){this._w=e,this._onChangeCallback()}set(e,t,i,a){return this._x=e,this._y=t,this._z=i,this._w=a,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._w)}copy(e){return this._x=e.x,this._y=e.y,this._z=e.z,this._w=e.w,this._onChangeCallback(),this}setFromEuler(e,t=!0){let i=e._x,a=e._y,s=e._z,r=e._order,A=Math.cos,o=Math.sin,c=A(i/2),h=A(a/2),l=A(s/2),m=o(i/2),f=o(a/2),u=o(s/2);switch(r){case"XYZ":this._x=m*h*l+c*f*u,this._y=c*f*l-m*h*u,this._z=c*h*u+m*f*l,this._w=c*h*l-m*f*u;break;case"YXZ":this._x=m*h*l+c*f*u,this._y=c*f*l-m*h*u,this._z=c*h*u-m*f*l,this._w=c*h*l+m*f*u;break;case"ZXY":this._x=m*h*l-c*f*u,this._y=c*f*l+m*h*u,this._z=c*h*u+m*f*l,this._w=c*h*l-m*f*u;break;case"ZYX":this._x=m*h*l-c*f*u,this._y=c*f*l+m*h*u,this._z=c*h*u-m*f*l,this._w=c*h*l+m*f*u;break;case"YZX":this._x=m*h*l+c*f*u,this._y=c*f*l+m*h*u,this._z=c*h*u-m*f*l,this._w=c*h*l-m*f*u;break;case"XZY":this._x=m*h*l-c*f*u,this._y=c*f*l-m*h*u,this._z=c*h*u+m*f*l,this._w=c*h*l+m*f*u;break;default:console.warn("THREE.Quaternion: .setFromEuler() encountered an unknown order: "+r)}return t===!0&&this._onChangeCallback(),this}setFromAxisAngle(e,t){let i=t/2,a=Math.sin(i);return this._x=e.x*a,this._y=e.y*a,this._z=e.z*a,this._w=Math.cos(i),this._onChangeCallback(),this}setFromRotationMatrix(e){let t=e.elements,i=t[0],a=t[4],s=t[8],r=t[1],A=t[5],o=t[9],c=t[2],h=t[6],l=t[10],m=i+A+l;if(m>0){let f=.5/Math.sqrt(m+1);this._w=.25/f,this._x=(h-o)*f,this._y=(s-c)*f,this._z=(r-a)*f}else if(i>A&&i>l){let f=2*Math.sqrt(1+i-A-l);this._w=(h-o)/f,this._x=.25*f,this._y=(a+r)/f,this._z=(s+c)/f}else if(A>l){let f=2*Math.sqrt(1+A-i-l);this._w=(s-c)/f,this._x=(a+r)/f,this._y=.25*f,this._z=(o+h)/f}else{let f=2*Math.sqrt(1+l-i-A);this._w=(r-a)/f,this._x=(s+c)/f,this._y=(o+h)/f,this._z=.25*f}return this._onChangeCallback(),this}setFromUnitVectors(e,t){let i=e.dot(t)+1;return i<1e-8?(i=0,Math.abs(e.x)>Math.abs(e.z)?(this._x=-e.y,this._y=e.x,this._z=0,this._w=i):(this._x=0,this._y=-e.z,this._z=e.y,this._w=i)):(this._x=e.y*t.z-e.z*t.y,this._y=e.z*t.x-e.x*t.z,this._z=e.x*t.y-e.y*t.x,this._w=i),this.normalize()}angleTo(e){return 2*Math.acos(Math.abs(je(this.dot(e),-1,1)))}rotateTowards(e,t){let i=this.angleTo(e);if(i===0)return this;let a=Math.min(1,t/i);return this.slerp(e,a),this}identity(){return this.set(0,0,0,1)}invert(){return this.conjugate()}conjugate(){return this._x*=-1,this._y*=-1,this._z*=-1,this._onChangeCallback(),this}dot(e){return this._x*e._x+this._y*e._y+this._z*e._z+this._w*e._w}lengthSq(){return this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w}length(){return Math.sqrt(this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w)}normalize(){let e=this.length();return e===0?(this._x=0,this._y=0,this._z=0,this._w=1):(e=1/e,this._x=this._x*e,this._y=this._y*e,this._z=this._z*e,this._w=this._w*e),this._onChangeCallback(),this}multiply(e){return this.multiplyQuaternions(this,e)}premultiply(e){return this.multiplyQuaternions(e,this)}multiplyQuaternions(e,t){let i=e._x,a=e._y,s=e._z,r=e._w,A=t._x,o=t._y,c=t._z,h=t._w;return this._x=i*h+r*A+a*c-s*o,this._y=a*h+r*o+s*A-i*c,this._z=s*h+r*c+i*o-a*A,this._w=r*h-i*A-a*o-s*c,this._onChangeCallback(),this}slerp(e,t){if(t===0)return this;if(t===1)return this.copy(e);let i=this._x,a=this._y,s=this._z,r=this._w,A=r*e._w+i*e._x+a*e._y+s*e._z;if(A<0?(this._w=-e._w,this._x=-e._x,this._y=-e._y,this._z=-e._z,A=-A):this.copy(e),A>=1)return this._w=r,this._x=i,this._y=a,this._z=s,this;let o=1-A*A;if(o<=Number.EPSILON){let f=1-t;return this._w=f*r+t*this._w,this._x=f*i+t*this._x,this._y=f*a+t*this._y,this._z=f*s+t*this._z,this.normalize(),this}let c=Math.sqrt(o),h=Math.atan2(c,A),l=Math.sin((1-t)*h)/c,m=Math.sin(t*h)/c;return this._w=r*l+this._w*m,this._x=i*l+this._x*m,this._y=a*l+this._y*m,this._z=s*l+this._z*m,this._onChangeCallback(),this}slerpQuaternions(e,t,i){return this.copy(e).slerp(t,i)}random(){let e=2*Math.PI*Math.random(),t=2*Math.PI*Math.random(),i=Math.random(),a=Math.sqrt(1-i),s=Math.sqrt(i);return this.set(a*Math.sin(e),a*Math.cos(e),s*Math.sin(t),s*Math.cos(t))}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._w===this._w}fromArray(e,t=0){return this._x=e[t],this._y=e[t+1],this._z=e[t+2],this._w=e[t+3],this._onChangeCallback(),this}toArray(e=[],t=0){return e[t]=this._x,e[t+1]=this._y,e[t+2]=this._z,e[t+3]=this._w,e}fromBufferAttribute(e,t){return this._x=e.getX(t),this._y=e.getY(t),this._z=e.getZ(t),this._w=e.getW(t),this._onChangeCallback(),this}toJSON(){return this.toArray()}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._w}},T=class n{constructor(e=0,t=0,i=0){n.prototype.isVector3=!0,this.x=e,this.y=t,this.z=i}set(e,t,i){return i===void 0&&(i=this.z),this.x=e,this.y=t,this.z=i,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;case 2:this.z=t;break;default:throw new Error("index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;default:throw new Error("index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y,this.z)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this.z=e.z+t.z,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this.z+=e.z*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this.z=e.z-t.z,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this}multiplyVectors(e,t){return this.x=e.x*t.x,this.y=e.y*t.y,this.z=e.z*t.z,this}applyEuler(e){return this.applyQuaternion(Sc.setFromEuler(e))}applyAxisAngle(e,t){return this.applyQuaternion(Sc.setFromAxisAngle(e,t))}applyMatrix3(e){let t=this.x,i=this.y,a=this.z,s=e.elements;return this.x=s[0]*t+s[3]*i+s[6]*a,this.y=s[1]*t+s[4]*i+s[7]*a,this.z=s[2]*t+s[5]*i+s[8]*a,this}applyNormalMatrix(e){return this.applyMatrix3(e).normalize()}applyMatrix4(e){let t=this.x,i=this.y,a=this.z,s=e.elements,r=1/(s[3]*t+s[7]*i+s[11]*a+s[15]);return this.x=(s[0]*t+s[4]*i+s[8]*a+s[12])*r,this.y=(s[1]*t+s[5]*i+s[9]*a+s[13])*r,this.z=(s[2]*t+s[6]*i+s[10]*a+s[14])*r,this}applyQuaternion(e){let t=this.x,i=this.y,a=this.z,s=e.x,r=e.y,A=e.z,o=e.w,c=2*(r*a-A*i),h=2*(A*t-s*a),l=2*(s*i-r*t);return this.x=t+o*c+r*l-A*h,this.y=i+o*h+A*c-s*l,this.z=a+o*l+s*h-r*c,this}project(e){return this.applyMatrix4(e.matrixWorldInverse).applyMatrix4(e.projectionMatrix)}unproject(e){return this.applyMatrix4(e.projectionMatrixInverse).applyMatrix4(e.matrixWorld)}transformDirection(e){let t=this.x,i=this.y,a=this.z,s=e.elements;return this.x=s[0]*t+s[4]*i+s[8]*a,this.y=s[1]*t+s[5]*i+s[9]*a,this.z=s[2]*t+s[6]*i+s[10]*a,this.normalize()}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this}divideScalar(e){return this.multiplyScalar(1/e)}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this}clamp(e,t){return this.x=je(this.x,e.x,t.x),this.y=je(this.y,e.y,t.y),this.z=je(this.z,e.z,t.z),this}clampScalar(e,t){return this.x=je(this.x,e,t),this.y=je(this.y,e,t),this.z=je(this.z,e,t),this}clampLength(e,t){let i=this.length();return this.divideScalar(i||1).multiplyScalar(je(i,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this.z+=(e.z-this.z)*t,this}lerpVectors(e,t,i){return this.x=e.x+(t.x-e.x)*i,this.y=e.y+(t.y-e.y)*i,this.z=e.z+(t.z-e.z)*i,this}cross(e){return this.crossVectors(this,e)}crossVectors(e,t){let i=e.x,a=e.y,s=e.z,r=t.x,A=t.y,o=t.z;return this.x=a*o-s*A,this.y=s*r-i*o,this.z=i*A-a*r,this}projectOnVector(e){let t=e.lengthSq();if(t===0)return this.set(0,0,0);let i=e.dot(this)/t;return this.copy(e).multiplyScalar(i)}projectOnPlane(e){return gA.copy(this).projectOnVector(e),this.sub(gA)}reflect(e){return this.sub(gA.copy(e).multiplyScalar(2*this.dot(e)))}angleTo(e){let t=Math.sqrt(this.lengthSq()*e.lengthSq());if(t===0)return Math.PI/2;let i=this.dot(e)/t;return Math.acos(je(i,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){let t=this.x-e.x,i=this.y-e.y,a=this.z-e.z;return t*t+i*i+a*a}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)+Math.abs(this.z-e.z)}setFromSpherical(e){return this.setFromSphericalCoords(e.radius,e.phi,e.theta)}setFromSphericalCoords(e,t,i){let a=Math.sin(t)*e;return this.x=a*Math.sin(i),this.y=Math.cos(t)*e,this.z=a*Math.cos(i),this}setFromCylindrical(e){return this.setFromCylindricalCoords(e.radius,e.theta,e.y)}setFromCylindricalCoords(e,t,i){return this.x=e*Math.sin(t),this.y=i,this.z=e*Math.cos(t),this}setFromMatrixPosition(e){let t=e.elements;return this.x=t[12],this.y=t[13],this.z=t[14],this}setFromMatrixScale(e){let t=this.setFromMatrixColumn(e,0).length(),i=this.setFromMatrixColumn(e,1).length(),a=this.setFromMatrixColumn(e,2).length();return this.x=t,this.y=i,this.z=a,this}setFromMatrixColumn(e,t){return this.fromArray(e.elements,t*4)}setFromMatrix3Column(e,t){return this.fromArray(e.elements,t*3)}setFromEuler(e){return this.x=e._x,this.y=e._y,this.z=e._z,this}setFromColor(e){return this.x=e.r,this.y=e.g,this.z=e.b,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this.z=e[t+2],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e[t+2]=this.z,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this.z=e.getZ(t),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this}randomDirection(){let e=Math.random()*Math.PI*2,t=Math.random()*2-1,i=Math.sqrt(1-t*t);return this.x=i*Math.cos(e),this.y=t,this.z=i*Math.sin(e),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z}},gA=new T,Sc=new Bi,ze=class n{constructor(e,t,i,a,s,r,A,o,c){n.prototype.isMatrix3=!0,this.elements=[1,0,0,0,1,0,0,0,1],e!==void 0&&this.set(e,t,i,a,s,r,A,o,c)}set(e,t,i,a,s,r,A,o,c){let h=this.elements;return h[0]=e,h[1]=a,h[2]=A,h[3]=t,h[4]=s,h[5]=o,h[6]=i,h[7]=r,h[8]=c,this}identity(){return this.set(1,0,0,0,1,0,0,0,1),this}copy(e){let t=this.elements,i=e.elements;return t[0]=i[0],t[1]=i[1],t[2]=i[2],t[3]=i[3],t[4]=i[4],t[5]=i[5],t[6]=i[6],t[7]=i[7],t[8]=i[8],this}extractBasis(e,t,i){return e.setFromMatrix3Column(this,0),t.setFromMatrix3Column(this,1),i.setFromMatrix3Column(this,2),this}setFromMatrix4(e){let t=e.elements;return this.set(t[0],t[4],t[8],t[1],t[5],t[9],t[2],t[6],t[10]),this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,t){let i=e.elements,a=t.elements,s=this.elements,r=i[0],A=i[3],o=i[6],c=i[1],h=i[4],l=i[7],m=i[2],f=i[5],u=i[8],p=a[0],g=a[3],d=a[6],b=a[1],E=a[4],I=a[7],C=a[2],x=a[5],v=a[8];return s[0]=r*p+A*b+o*C,s[3]=r*g+A*E+o*x,s[6]=r*d+A*I+o*v,s[1]=c*p+h*b+l*C,s[4]=c*g+h*E+l*x,s[7]=c*d+h*I+l*v,s[2]=m*p+f*b+u*C,s[5]=m*g+f*E+u*x,s[8]=m*d+f*I+u*v,this}multiplyScalar(e){let t=this.elements;return t[0]*=e,t[3]*=e,t[6]*=e,t[1]*=e,t[4]*=e,t[7]*=e,t[2]*=e,t[5]*=e,t[8]*=e,this}determinant(){let e=this.elements,t=e[0],i=e[1],a=e[2],s=e[3],r=e[4],A=e[5],o=e[6],c=e[7],h=e[8];return t*r*h-t*A*c-i*s*h+i*A*o+a*s*c-a*r*o}invert(){let e=this.elements,t=e[0],i=e[1],a=e[2],s=e[3],r=e[4],A=e[5],o=e[6],c=e[7],h=e[8],l=h*r-A*c,m=A*o-h*s,f=c*s-r*o,u=t*l+i*m+a*f;if(u===0)return this.set(0,0,0,0,0,0,0,0,0);let p=1/u;return e[0]=l*p,e[1]=(a*c-h*i)*p,e[2]=(A*i-a*r)*p,e[3]=m*p,e[4]=(h*t-a*o)*p,e[5]=(a*s-A*t)*p,e[6]=f*p,e[7]=(i*o-c*t)*p,e[8]=(r*t-i*s)*p,this}transpose(){let e,t=this.elements;return e=t[1],t[1]=t[3],t[3]=e,e=t[2],t[2]=t[6],t[6]=e,e=t[5],t[5]=t[7],t[7]=e,this}getNormalMatrix(e){return this.setFromMatrix4(e).invert().transpose()}transposeIntoArray(e){let t=this.elements;return e[0]=t[0],e[1]=t[3],e[2]=t[6],e[3]=t[1],e[4]=t[4],e[5]=t[7],e[6]=t[2],e[7]=t[5],e[8]=t[8],this}setUvTransform(e,t,i,a,s,r,A){let o=Math.cos(s),c=Math.sin(s);return this.set(i*o,i*c,-i*(o*r+c*A)+r+e,-a*c,a*o,-a*(-c*r+o*A)+A+t,0,0,1),this}scale(e,t){return this.premultiply(pA.makeScale(e,t)),this}rotate(e){return this.premultiply(pA.makeRotation(-e)),this}translate(e,t){return this.premultiply(pA.makeTranslation(e,t)),this}makeTranslation(e,t){return e.isVector2?this.set(1,0,e.x,0,1,e.y,0,0,1):this.set(1,0,e,0,1,t,0,0,1),this}makeRotation(e){let t=Math.cos(e),i=Math.sin(e);return this.set(t,-i,0,i,t,0,0,0,1),this}makeScale(e,t){return this.set(e,0,0,0,t,0,0,0,1),this}equals(e){let t=this.elements,i=e.elements;for(let a=0;a<9;a++)if(t[a]!==i[a])return!1;return!0}fromArray(e,t=0){for(let i=0;i<9;i++)this.elements[i]=e[i+t];return this}toArray(e=[],t=0){let i=this.elements;return e[t]=i[0],e[t+1]=i[1],e[t+2]=i[2],e[t+3]=i[3],e[t+4]=i[4],e[t+5]=i[5],e[t+6]=i[6],e[t+7]=i[7],e[t+8]=i[8],e}clone(){return new this.constructor().fromArray(this.elements)}},pA=new ze;function Ho(n){for(let e=n.length-1;e>=0;--e)if(n[e]>=65535)return!0;return!1}function la(n){return document.createElementNS("http://www.w3.org/1999/xhtml",n)}function Kh(){let n=la("canvas");return n.style.display="block",n}var vc={};function Dn(n){n in vc||(vc[n]=!0,console.warn(n))}function Jh(n,e,t){return new Promise(function(i,a){function s(){switch(n.clientWaitSync(e,n.SYNC_FLUSH_COMMANDS_BIT,0)){case n.WAIT_FAILED:a();break;case n.TIMEOUT_EXPIRED:setTimeout(s,t);break;default:i()}}setTimeout(s,t)})}var wc=new ze().set(.4123908,.3575843,.1804808,.212639,.7151687,.0721923,.0193308,.1191948,.9505322),_c=new ze().set(3.2409699,-1.5373832,-.4986108,-.9692436,1.8759675,.0415551,.0556301,-.203977,1.0569715);function Id(){let n={enabled:!0,workingColorSpace:Ji,spaces:{},convert:function(a,s,r){return this.enabled===!1||s===r||!s||!r||(this.spaces[s].transfer===tt&&(a.r=Ci(a.r),a.g=Ci(a.g),a.b=Ci(a.b)),this.spaces[s].primaries!==this.spaces[r].primaries&&(a.applyMatrix3(this.spaces[s].toXYZ),a.applyMatrix3(this.spaces[r].fromXYZ)),this.spaces[r].transfer===tt&&(a.r=vn(a.r),a.g=vn(a.g),a.b=vn(a.b))),a},workingToColorSpace:function(a,s){return this.convert(a,this.workingColorSpace,s)},colorSpaceToWorking:function(a,s){return this.convert(a,s,this.workingColorSpace)},getPrimaries:function(a){return this.spaces[a].primaries},getTransfer:function(a){return a===Si?ca:this.spaces[a].transfer},getToneMappingMode:function(a){return this.spaces[a].outputColorSpaceConfig.toneMappingMode||"standard"},getLuminanceCoefficients:function(a,s=this.workingColorSpace){return a.fromArray(this.spaces[s].luminanceCoefficients)},define:function(a){Object.assign(this.spaces,a)},_getMatrix:function(a,s,r){return a.copy(this.spaces[s].toXYZ).multiply(this.spaces[r].fromXYZ)},_getDrawingBufferColorSpace:function(a){return this.spaces[a].outputColorSpaceConfig.drawingBufferColorSpace},_getUnpackColorSpace:function(a=this.workingColorSpace){return this.spaces[a].workingColorSpaceConfig.unpackColorSpace},fromWorkingColorSpace:function(a,s){return Dn("THREE.ColorManagement: .fromWorkingColorSpace() has been renamed to .workingToColorSpace()."),n.workingToColorSpace(a,s)},toWorkingColorSpace:function(a,s){return Dn("THREE.ColorManagement: .toWorkingColorSpace() has been renamed to .colorSpaceToWorking()."),n.colorSpaceToWorking(a,s)}},e=[.64,.33,.3,.6,.15,.06],t=[.2126,.7152,.0722],i=[.3127,.329];return n.define({[Ji]:{primaries:e,whitePoint:i,transfer:ca,toXYZ:wc,fromXYZ:_c,luminanceCoefficients:t,workingColorSpaceConfig:{unpackColorSpace:Pt},outputColorSpaceConfig:{drawingBufferColorSpace:Pt}},[Pt]:{primaries:e,whitePoint:i,transfer:tt,toXYZ:wc,fromXYZ:_c,luminanceCoefficients:t,outputColorSpaceConfig:{drawingBufferColorSpace:Pt}}}),n}var Xe=Id();function Ci(n){return n<.04045?n*.0773993808:Math.pow(n*.9478672986+.0521327014,2.4)}function vn(n){return n<.0031308?n*12.92:1.055*Math.pow(n,.41666)-.055}var hn,Ds=class{static getDataURL(e,t="image/png"){if(/^data:/i.test(e.src)||typeof HTMLCanvasElement>"u")return e.src;let i;if(e instanceof HTMLCanvasElement)i=e;else{hn===void 0&&(hn=la("canvas")),hn.width=e.width,hn.height=e.height;let a=hn.getContext("2d");e instanceof ImageData?a.putImageData(e,0,0):a.drawImage(e,0,0,e.width,e.height),i=hn}return i.toDataURL(t)}static sRGBToLinear(e){if(typeof HTMLImageElement<"u"&&e instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&e instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&e instanceof ImageBitmap){let t=la("canvas");t.width=e.width,t.height=e.height;let i=t.getContext("2d");i.drawImage(e,0,0,e.width,e.height);let a=i.getImageData(0,0,e.width,e.height),s=a.data;for(let r=0;r<s.length;r++)s[r]=Ci(s[r]/255)*255;return i.putImageData(a,0,0),t}else if(e.data){let t=e.data.slice(0);for(let i=0;i<t.length;i++)t instanceof Uint8Array||t instanceof Uint8ClampedArray?t[i]=Math.floor(Ci(t[i]/255)*255):t[i]=Ci(t[i]);return{data:t,width:e.width,height:e.height}}else return console.warn("THREE.ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied."),e}},Ed=0,Qn=class{constructor(e=null){this.isSource=!0,Object.defineProperty(this,"id",{value:Ed++}),this.uuid=ri(),this.data=e,this.dataReady=!0,this.version=0}getSize(e){let t=this.data;return typeof HTMLVideoElement<"u"&&t instanceof HTMLVideoElement?e.set(t.videoWidth,t.videoHeight,0):t instanceof VideoFrame?e.set(t.displayHeight,t.displayWidth,0):t!==null?e.set(t.width,t.height,t.depth||0):e.set(0,0,0),e}set needsUpdate(e){e===!0&&this.version++}toJSON(e){let t=e===void 0||typeof e=="string";if(!t&&e.images[this.uuid]!==void 0)return e.images[this.uuid];let i={uuid:this.uuid,url:""},a=this.data;if(a!==null){let s;if(Array.isArray(a)){s=[];for(let r=0,A=a.length;r<A;r++)a[r].isDataTexture?s.push(mA(a[r].image)):s.push(mA(a[r]))}else s=mA(a);i.url=s}return t||(e.images[this.uuid]=i),i}};function mA(n){return typeof HTMLImageElement<"u"&&n instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&n instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&n instanceof ImageBitmap?Ds.getDataURL(n):n.data?{data:Array.from(n.data),width:n.width,height:n.height,type:n.data.constructor.name}:(console.warn("THREE.Texture: Unable to serialize Texture."),{})}var Cd=0,bA=new T,Bt=class n extends Ai{constructor(e=n.DEFAULT_IMAGE,t=n.DEFAULT_MAPPING,i=Ri,a=Ri,s=Zt,r=Pi,A=qt,o=ei,c=n.DEFAULT_ANISOTROPY,h=Si){super(),this.isTexture=!0,Object.defineProperty(this,"id",{value:Cd++}),this.uuid=ri(),this.name="",this.source=new Qn(e),this.mipmaps=[],this.mapping=t,this.channel=0,this.wrapS=i,this.wrapT=a,this.magFilter=s,this.minFilter=r,this.anisotropy=c,this.format=A,this.internalFormat=null,this.type=o,this.offset=new Ae(0,0),this.repeat=new Ae(1,1),this.center=new Ae(0,0),this.rotation=0,this.matrixAutoUpdate=!0,this.matrix=new ze,this.generateMipmaps=!0,this.premultiplyAlpha=!1,this.flipY=!0,this.unpackAlignment=4,this.colorSpace=h,this.userData={},this.updateRanges=[],this.version=0,this.onUpdate=null,this.renderTarget=null,this.isRenderTargetTexture=!1,this.isArrayTexture=!!(e&&e.depth&&e.depth>1),this.pmremVersion=0}get width(){return this.source.getSize(bA).x}get height(){return this.source.getSize(bA).y}get depth(){return this.source.getSize(bA).z}get image(){return this.source.data}set image(e=null){this.source.data=e}updateMatrix(){this.matrix.setUvTransform(this.offset.x,this.offset.y,this.repeat.x,this.repeat.y,this.rotation,this.center.x,this.center.y)}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}clone(){return new this.constructor().copy(this)}copy(e){return this.name=e.name,this.source=e.source,this.mipmaps=e.mipmaps.slice(0),this.mapping=e.mapping,this.channel=e.channel,this.wrapS=e.wrapS,this.wrapT=e.wrapT,this.magFilter=e.magFilter,this.minFilter=e.minFilter,this.anisotropy=e.anisotropy,this.format=e.format,this.internalFormat=e.internalFormat,this.type=e.type,this.offset.copy(e.offset),this.repeat.copy(e.repeat),this.center.copy(e.center),this.rotation=e.rotation,this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrix.copy(e.matrix),this.generateMipmaps=e.generateMipmaps,this.premultiplyAlpha=e.premultiplyAlpha,this.flipY=e.flipY,this.unpackAlignment=e.unpackAlignment,this.colorSpace=e.colorSpace,this.renderTarget=e.renderTarget,this.isRenderTargetTexture=e.isRenderTargetTexture,this.isArrayTexture=e.isArrayTexture,this.userData=JSON.parse(JSON.stringify(e.userData)),this.needsUpdate=!0,this}setValues(e){for(let t in e){let i=e[t];if(i===void 0){console.warn(`THREE.Texture.setValues(): parameter '${t}' has value of undefined.`);continue}let a=this[t];if(a===void 0){console.warn(`THREE.Texture.setValues(): property '${t}' does not exist.`);continue}a&&i&&a.isVector2&&i.isVector2||a&&i&&a.isVector3&&i.isVector3||a&&i&&a.isMatrix3&&i.isMatrix3?a.copy(i):this[t]=i}}toJSON(e){let t=e===void 0||typeof e=="string";if(!t&&e.textures[this.uuid]!==void 0)return e.textures[this.uuid];let i={metadata:{version:4.7,type:"Texture",generator:"Texture.toJSON"},uuid:this.uuid,name:this.name,image:this.source.toJSON(e).uuid,mapping:this.mapping,channel:this.channel,repeat:[this.repeat.x,this.repeat.y],offset:[this.offset.x,this.offset.y],center:[this.center.x,this.center.y],rotation:this.rotation,wrap:[this.wrapS,this.wrapT],format:this.format,internalFormat:this.internalFormat,type:this.type,colorSpace:this.colorSpace,minFilter:this.minFilter,magFilter:this.magFilter,anisotropy:this.anisotropy,flipY:this.flipY,generateMipmaps:this.generateMipmaps,premultiplyAlpha:this.premultiplyAlpha,unpackAlignment:this.unpackAlignment};return Object.keys(this.userData).length>0&&(i.userData=this.userData),t||(e.textures[this.uuid]=i),i}dispose(){this.dispatchEvent({type:"dispose"})}transformUv(e){if(this.mapping!==Qo)return e;if(e.applyMatrix3(this.matrix),e.x<0||e.x>1)switch(this.wrapS){case Ss:e.x=e.x-Math.floor(e.x);break;case Ri:e.x=e.x<0?0:1;break;case vs:Math.abs(Math.floor(e.x)%2)===1?e.x=Math.ceil(e.x)-e.x:e.x=e.x-Math.floor(e.x);break}if(e.y<0||e.y>1)switch(this.wrapT){case Ss:e.y=e.y-Math.floor(e.y);break;case Ri:e.y=e.y<0?0:1;break;case vs:Math.abs(Math.floor(e.y)%2)===1?e.y=Math.ceil(e.y)-e.y:e.y=e.y-Math.floor(e.y);break}return this.flipY&&(e.y=1-e.y),e}set needsUpdate(e){e===!0&&(this.version++,this.source.needsUpdate=!0)}set needsPMREMUpdate(e){e===!0&&this.pmremVersion++}};Bt.DEFAULT_IMAGE=null;Bt.DEFAULT_MAPPING=Qo;Bt.DEFAULT_ANISOTROPY=1;var lt=class n{constructor(e=0,t=0,i=0,a=1){n.prototype.isVector4=!0,this.x=e,this.y=t,this.z=i,this.w=a}get width(){return this.z}set width(e){this.z=e}get height(){return this.w}set height(e){this.w=e}set(e,t,i,a){return this.x=e,this.y=t,this.z=i,this.w=a,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this.w=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setW(e){return this.w=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;case 2:this.z=t;break;case 3:this.w=t;break;default:throw new Error("index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;case 3:return this.w;default:throw new Error("index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y,this.z,this.w)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this.w=e.w!==void 0?e.w:1,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this.w+=e.w,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this.w+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this.z=e.z+t.z,this.w=e.w+t.w,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this.z+=e.z*t,this.w+=e.w*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this.w-=e.w,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this.w-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this.z=e.z-t.z,this.w=e.w-t.w,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this.w*=e.w,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this.w*=e,this}applyMatrix4(e){let t=this.x,i=this.y,a=this.z,s=this.w,r=e.elements;return this.x=r[0]*t+r[4]*i+r[8]*a+r[12]*s,this.y=r[1]*t+r[5]*i+r[9]*a+r[13]*s,this.z=r[2]*t+r[6]*i+r[10]*a+r[14]*s,this.w=r[3]*t+r[7]*i+r[11]*a+r[15]*s,this}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this.w/=e.w,this}divideScalar(e){return this.multiplyScalar(1/e)}setAxisAngleFromQuaternion(e){this.w=2*Math.acos(e.w);let t=Math.sqrt(1-e.w*e.w);return t<1e-4?(this.x=1,this.y=0,this.z=0):(this.x=e.x/t,this.y=e.y/t,this.z=e.z/t),this}setAxisAngleFromRotationMatrix(e){let t,i,a,s,o=e.elements,c=o[0],h=o[4],l=o[8],m=o[1],f=o[5],u=o[9],p=o[2],g=o[6],d=o[10];if(Math.abs(h-m)<.01&&Math.abs(l-p)<.01&&Math.abs(u-g)<.01){if(Math.abs(h+m)<.1&&Math.abs(l+p)<.1&&Math.abs(u+g)<.1&&Math.abs(c+f+d-3)<.1)return this.set(1,0,0,0),this;t=Math.PI;let E=(c+1)/2,I=(f+1)/2,C=(d+1)/2,x=(h+m)/4,v=(l+p)/4,_=(u+g)/4;return E>I&&E>C?E<.01?(i=0,a=.707106781,s=.707106781):(i=Math.sqrt(E),a=x/i,s=v/i):I>C?I<.01?(i=.707106781,a=0,s=.707106781):(a=Math.sqrt(I),i=x/a,s=_/a):C<.01?(i=.707106781,a=.707106781,s=0):(s=Math.sqrt(C),i=v/s,a=_/s),this.set(i,a,s,t),this}let b=Math.sqrt((g-u)*(g-u)+(l-p)*(l-p)+(m-h)*(m-h));return Math.abs(b)<.001&&(b=1),this.x=(g-u)/b,this.y=(l-p)/b,this.z=(m-h)/b,this.w=Math.acos((c+f+d-1)/2),this}setFromMatrixPosition(e){let t=e.elements;return this.x=t[12],this.y=t[13],this.z=t[14],this.w=t[15],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this.w=Math.min(this.w,e.w),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this.w=Math.max(this.w,e.w),this}clamp(e,t){return this.x=je(this.x,e.x,t.x),this.y=je(this.y,e.y,t.y),this.z=je(this.z,e.z,t.z),this.w=je(this.w,e.w,t.w),this}clampScalar(e,t){return this.x=je(this.x,e,t),this.y=je(this.y,e,t),this.z=je(this.z,e,t),this.w=je(this.w,e,t),this}clampLength(e,t){let i=this.length();return this.divideScalar(i||1).multiplyScalar(je(i,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this.w=Math.floor(this.w),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this.w=Math.ceil(this.w),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this.w=Math.round(this.w),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this.w=Math.trunc(this.w),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this.w=-this.w,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z+this.w*e.w}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)+Math.abs(this.w)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this.z+=(e.z-this.z)*t,this.w+=(e.w-this.w)*t,this}lerpVectors(e,t,i){return this.x=e.x+(t.x-e.x)*i,this.y=e.y+(t.y-e.y)*i,this.z=e.z+(t.z-e.z)*i,this.w=e.w+(t.w-e.w)*i,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z&&e.w===this.w}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this.z=e[t+2],this.w=e[t+3],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e[t+2]=this.z,e[t+3]=this.w,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this.z=e.getZ(t),this.w=e.getW(t),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this.w=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z,yield this.w}},Qs=class extends Ai{constructor(e=1,t=1,i={}){super(),i=Object.assign({generateMipmaps:!1,internalFormat:null,minFilter:Zt,depthBuffer:!0,stencilBuffer:!1,resolveDepthBuffer:!0,resolveStencilBuffer:!0,depthTexture:null,samples:0,count:1,depth:1,multiview:!1},i),this.isRenderTarget=!0,this.width=e,this.height=t,this.depth=i.depth,this.scissor=new lt(0,0,e,t),this.scissorTest=!1,this.viewport=new lt(0,0,e,t);let a={width:e,height:t,depth:i.depth},s=new Bt(a);this.textures=[];let r=i.count;for(let A=0;A<r;A++)this.textures[A]=s.clone(),this.textures[A].isRenderTargetTexture=!0,this.textures[A].renderTarget=this;this._setTextureOptions(i),this.depthBuffer=i.depthBuffer,this.stencilBuffer=i.stencilBuffer,this.resolveDepthBuffer=i.resolveDepthBuffer,this.resolveStencilBuffer=i.resolveStencilBuffer,this._depthTexture=null,this.depthTexture=i.depthTexture,this.samples=i.samples,this.multiview=i.multiview}_setTextureOptions(e={}){let t={minFilter:Zt,generateMipmaps:!1,flipY:!1,internalFormat:null};e.mapping!==void 0&&(t.mapping=e.mapping),e.wrapS!==void 0&&(t.wrapS=e.wrapS),e.wrapT!==void 0&&(t.wrapT=e.wrapT),e.wrapR!==void 0&&(t.wrapR=e.wrapR),e.magFilter!==void 0&&(t.magFilter=e.magFilter),e.minFilter!==void 0&&(t.minFilter=e.minFilter),e.format!==void 0&&(t.format=e.format),e.type!==void 0&&(t.type=e.type),e.anisotropy!==void 0&&(t.anisotropy=e.anisotropy),e.colorSpace!==void 0&&(t.colorSpace=e.colorSpace),e.flipY!==void 0&&(t.flipY=e.flipY),e.generateMipmaps!==void 0&&(t.generateMipmaps=e.generateMipmaps),e.internalFormat!==void 0&&(t.internalFormat=e.internalFormat);for(let i=0;i<this.textures.length;i++)this.textures[i].setValues(t)}get texture(){return this.textures[0]}set texture(e){this.textures[0]=e}set depthTexture(e){this._depthTexture!==null&&(this._depthTexture.renderTarget=null),e!==null&&(e.renderTarget=this),this._depthTexture=e}get depthTexture(){return this._depthTexture}setSize(e,t,i=1){if(this.width!==e||this.height!==t||this.depth!==i){this.width=e,this.height=t,this.depth=i;for(let a=0,s=this.textures.length;a<s;a++)this.textures[a].image.width=e,this.textures[a].image.height=t,this.textures[a].image.depth=i,this.textures[a].isArrayTexture=this.textures[a].image.depth>1;this.dispose()}this.viewport.set(0,0,e,t),this.scissor.set(0,0,e,t)}clone(){return new this.constructor().copy(this)}copy(e){this.width=e.width,this.height=e.height,this.depth=e.depth,this.scissor.copy(e.scissor),this.scissorTest=e.scissorTest,this.viewport.copy(e.viewport),this.textures.length=0;for(let t=0,i=e.textures.length;t<i;t++){this.textures[t]=e.textures[t].clone(),this.textures[t].isRenderTargetTexture=!0,this.textures[t].renderTarget=this;let a=Object.assign({},e.textures[t].image);this.textures[t].source=new Qn(a)}return this.depthBuffer=e.depthBuffer,this.stencilBuffer=e.stencilBuffer,this.resolveDepthBuffer=e.resolveDepthBuffer,this.resolveStencilBuffer=e.resolveStencilBuffer,e.depthTexture!==null&&(this.depthTexture=e.depthTexture.clone()),this.samples=e.samples,this}dispose(){this.dispatchEvent({type:"dispose"})}},oi=class extends Qs{constructor(e=1,t=1,i={}){super(e,t,i),this.isWebGLRenderTarget=!0}},da=class extends Bt{constructor(e=null,t=1,i=1,a=1){super(null),this.isDataArrayTexture=!0,this.image={data:e,width:t,height:i,depth:a},this.magFilter=Dt,this.minFilter=Dt,this.wrapR=Ri,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1,this.layerUpdates=new Set}addLayerUpdate(e){this.layerUpdates.add(e)}clearLayerUpdates(){this.layerUpdates.clear()}};var Ts=class extends Bt{constructor(e=null,t=1,i=1,a=1){super(null),this.isData3DTexture=!0,this.image={data:e,width:t,height:i,depth:a},this.magFilter=Dt,this.minFilter=Dt,this.wrapR=Ri,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}};var ci=class{constructor(e=new T(1/0,1/0,1/0),t=new T(-1/0,-1/0,-1/0)){this.isBox3=!0,this.min=e,this.max=t}set(e,t){return this.min.copy(e),this.max.copy(t),this}setFromArray(e){this.makeEmpty();for(let t=0,i=e.length;t<i;t+=3)this.expandByPoint(Wt.fromArray(e,t));return this}setFromBufferAttribute(e){this.makeEmpty();for(let t=0,i=e.count;t<i;t++)this.expandByPoint(Wt.fromBufferAttribute(e,t));return this}setFromPoints(e){this.makeEmpty();for(let t=0,i=e.length;t<i;t++)this.expandByPoint(e[t]);return this}setFromCenterAndSize(e,t){let i=Wt.copy(t).multiplyScalar(.5);return this.min.copy(e).sub(i),this.max.copy(e).add(i),this}setFromObject(e,t=!1){return this.makeEmpty(),this.expandByObject(e,t)}clone(){return new this.constructor().copy(this)}copy(e){return this.min.copy(e.min),this.max.copy(e.max),this}makeEmpty(){return this.min.x=this.min.y=this.min.z=1/0,this.max.x=this.max.y=this.max.z=-1/0,this}isEmpty(){return this.max.x<this.min.x||this.max.y<this.min.y||this.max.z<this.min.z}getCenter(e){return this.isEmpty()?e.set(0,0,0):e.addVectors(this.min,this.max).multiplyScalar(.5)}getSize(e){return this.isEmpty()?e.set(0,0,0):e.subVectors(this.max,this.min)}expandByPoint(e){return this.min.min(e),this.max.max(e),this}expandByVector(e){return this.min.sub(e),this.max.add(e),this}expandByScalar(e){return this.min.addScalar(-e),this.max.addScalar(e),this}expandByObject(e,t=!1){e.updateWorldMatrix(!1,!1);let i=e.geometry;if(i!==void 0){let s=i.getAttribute("position");if(t===!0&&s!==void 0&&e.isInstancedMesh!==!0)for(let r=0,A=s.count;r<A;r++)e.isMesh===!0?e.getVertexPosition(r,Wt):Wt.fromBufferAttribute(s,r),Wt.applyMatrix4(e.matrixWorld),this.expandByPoint(Wt);else e.boundingBox!==void 0?(e.boundingBox===null&&e.computeBoundingBox(),Ka.copy(e.boundingBox)):(i.boundingBox===null&&i.computeBoundingBox(),Ka.copy(i.boundingBox)),Ka.applyMatrix4(e.matrixWorld),this.union(Ka)}let a=e.children;for(let s=0,r=a.length;s<r;s++)this.expandByObject(a[s],t);return this}containsPoint(e){return e.x>=this.min.x&&e.x<=this.max.x&&e.y>=this.min.y&&e.y<=this.max.y&&e.z>=this.min.z&&e.z<=this.max.z}containsBox(e){return this.min.x<=e.min.x&&e.max.x<=this.max.x&&this.min.y<=e.min.y&&e.max.y<=this.max.y&&this.min.z<=e.min.z&&e.max.z<=this.max.z}getParameter(e,t){return t.set((e.x-this.min.x)/(this.max.x-this.min.x),(e.y-this.min.y)/(this.max.y-this.min.y),(e.z-this.min.z)/(this.max.z-this.min.z))}intersectsBox(e){return e.max.x>=this.min.x&&e.min.x<=this.max.x&&e.max.y>=this.min.y&&e.min.y<=this.max.y&&e.max.z>=this.min.z&&e.min.z<=this.max.z}intersectsSphere(e){return this.clampPoint(e.center,Wt),Wt.distanceToSquared(e.center)<=e.radius*e.radius}intersectsPlane(e){let t,i;return e.normal.x>0?(t=e.normal.x*this.min.x,i=e.normal.x*this.max.x):(t=e.normal.x*this.max.x,i=e.normal.x*this.min.x),e.normal.y>0?(t+=e.normal.y*this.min.y,i+=e.normal.y*this.max.y):(t+=e.normal.y*this.max.y,i+=e.normal.y*this.min.y),e.normal.z>0?(t+=e.normal.z*this.min.z,i+=e.normal.z*this.max.z):(t+=e.normal.z*this.max.z,i+=e.normal.z*this.min.z),t<=-e.constant&&i>=-e.constant}intersectsTriangle(e){if(this.isEmpty())return!1;this.getCenter(Wn),Ja.subVectors(this.max,Wn),ln.subVectors(e.a,Wn),dn.subVectors(e.b,Wn),fn.subVectors(e.c,Wn),vi.subVectors(dn,ln),wi.subVectors(fn,dn),Gi.subVectors(ln,fn);let t=[0,-vi.z,vi.y,0,-wi.z,wi.y,0,-Gi.z,Gi.y,vi.z,0,-vi.x,wi.z,0,-wi.x,Gi.z,0,-Gi.x,-vi.y,vi.x,0,-wi.y,wi.x,0,-Gi.y,Gi.x,0];return!IA(t,ln,dn,fn,Ja)||(t=[1,0,0,0,1,0,0,0,1],!IA(t,ln,dn,fn,Ja))?!1:(Ya.crossVectors(vi,wi),t=[Ya.x,Ya.y,Ya.z],IA(t,ln,dn,fn,Ja))}clampPoint(e,t){return t.copy(e).clamp(this.min,this.max)}distanceToPoint(e){return this.clampPoint(e,Wt).distanceTo(e)}getBoundingSphere(e){return this.isEmpty()?e.makeEmpty():(this.getCenter(e.center),e.radius=this.getSize(Wt).length()*.5),e}intersect(e){return this.min.max(e.min),this.max.min(e.max),this.isEmpty()&&this.makeEmpty(),this}union(e){return this.min.min(e.min),this.max.max(e.max),this}applyMatrix4(e){return this.isEmpty()?this:(gi[0].set(this.min.x,this.min.y,this.min.z).applyMatrix4(e),gi[1].set(this.min.x,this.min.y,this.max.z).applyMatrix4(e),gi[2].set(this.min.x,this.max.y,this.min.z).applyMatrix4(e),gi[3].set(this.min.x,this.max.y,this.max.z).applyMatrix4(e),gi[4].set(this.max.x,this.min.y,this.min.z).applyMatrix4(e),gi[5].set(this.max.x,this.min.y,this.max.z).applyMatrix4(e),gi[6].set(this.max.x,this.max.y,this.min.z).applyMatrix4(e),gi[7].set(this.max.x,this.max.y,this.max.z).applyMatrix4(e),this.setFromPoints(gi),this)}translate(e){return this.min.add(e),this.max.add(e),this}equals(e){return e.min.equals(this.min)&&e.max.equals(this.max)}toJSON(){return{min:this.min.toArray(),max:this.max.toArray()}}fromJSON(e){return this.min.fromArray(e.min),this.max.fromArray(e.max),this}},gi=[new T,new T,new T,new T,new T,new T,new T,new T],Wt=new T,Ka=new ci,ln=new T,dn=new T,fn=new T,vi=new T,wi=new T,Gi=new T,Wn=new T,Ja=new T,Ya=new T,Hi=new T;function IA(n,e,t,i,a){for(let s=0,r=n.length-3;s<=r;s+=3){Hi.fromArray(n,s);let A=a.x*Math.abs(Hi.x)+a.y*Math.abs(Hi.y)+a.z*Math.abs(Hi.z),o=e.dot(Hi),c=t.dot(Hi),h=i.dot(Hi);if(Math.max(-Math.max(o,c,h),Math.min(o,c,h))>A)return!1}return!0}var yd=new ci,Kn=new T,EA=new T,hi=class{constructor(e=new T,t=-1){this.isSphere=!0,this.center=e,this.radius=t}set(e,t){return this.center.copy(e),this.radius=t,this}setFromPoints(e,t){let i=this.center;t!==void 0?i.copy(t):yd.setFromPoints(e).getCenter(i);let a=0;for(let s=0,r=e.length;s<r;s++)a=Math.max(a,i.distanceToSquared(e[s]));return this.radius=Math.sqrt(a),this}copy(e){return this.center.copy(e.center),this.radius=e.radius,this}isEmpty(){return this.radius<0}makeEmpty(){return this.center.set(0,0,0),this.radius=-1,this}containsPoint(e){return e.distanceToSquared(this.center)<=this.radius*this.radius}distanceToPoint(e){return e.distanceTo(this.center)-this.radius}intersectsSphere(e){let t=this.radius+e.radius;return e.center.distanceToSquared(this.center)<=t*t}intersectsBox(e){return e.intersectsSphere(this)}intersectsPlane(e){return Math.abs(e.distanceToPoint(this.center))<=this.radius}clampPoint(e,t){let i=this.center.distanceToSquared(e);return t.copy(e),i>this.radius*this.radius&&(t.sub(this.center).normalize(),t.multiplyScalar(this.radius).add(this.center)),t}getBoundingBox(e){return this.isEmpty()?(e.makeEmpty(),e):(e.set(this.center,this.center),e.expandByScalar(this.radius),e)}applyMatrix4(e){return this.center.applyMatrix4(e),this.radius=this.radius*e.getMaxScaleOnAxis(),this}translate(e){return this.center.add(e),this}expandByPoint(e){if(this.isEmpty())return this.center.copy(e),this.radius=0,this;Kn.subVectors(e,this.center);let t=Kn.lengthSq();if(t>this.radius*this.radius){let i=Math.sqrt(t),a=(i-this.radius)*.5;this.center.addScaledVector(Kn,a/i),this.radius+=a}return this}union(e){return e.isEmpty()?this:this.isEmpty()?(this.copy(e),this):(this.center.equals(e.center)===!0?this.radius=Math.max(this.radius,e.radius):(EA.subVectors(e.center,this.center).setLength(e.radius),this.expandByPoint(Kn.copy(e.center).add(EA)),this.expandByPoint(Kn.copy(e.center).sub(EA))),this)}equals(e){return e.center.equals(this.center)&&e.radius===this.radius}clone(){return new this.constructor().copy(this)}toJSON(){return{radius:this.radius,center:this.center.toArray()}}fromJSON(e){return this.radius=e.radius,this.center.fromArray(e.center),this}},pi=new T,CA=new T,Xa=new T,_i=new T,yA=new T,Za=new T,BA=new T,Yi=class{constructor(e=new T,t=new T(0,0,-1)){this.origin=e,this.direction=t}set(e,t){return this.origin.copy(e),this.direction.copy(t),this}copy(e){return this.origin.copy(e.origin),this.direction.copy(e.direction),this}at(e,t){return t.copy(this.origin).addScaledVector(this.direction,e)}lookAt(e){return this.direction.copy(e).sub(this.origin).normalize(),this}recast(e){return this.origin.copy(this.at(e,pi)),this}closestPointToPoint(e,t){t.subVectors(e,this.origin);let i=t.dot(this.direction);return i<0?t.copy(this.origin):t.copy(this.origin).addScaledVector(this.direction,i)}distanceToPoint(e){return Math.sqrt(this.distanceSqToPoint(e))}distanceSqToPoint(e){let t=pi.subVectors(e,this.origin).dot(this.direction);return t<0?this.origin.distanceToSquared(e):(pi.copy(this.origin).addScaledVector(this.direction,t),pi.distanceToSquared(e))}distanceSqToSegment(e,t,i,a){CA.copy(e).add(t).multiplyScalar(.5),Xa.copy(t).sub(e).normalize(),_i.copy(this.origin).sub(CA);let s=e.distanceTo(t)*.5,r=-this.direction.dot(Xa),A=_i.dot(this.direction),o=-_i.dot(Xa),c=_i.lengthSq(),h=Math.abs(1-r*r),l,m,f,u;if(h>0)if(l=r*o-A,m=r*A-o,u=s*h,l>=0)if(m>=-u)if(m<=u){let p=1/h;l*=p,m*=p,f=l*(l+r*m+2*A)+m*(r*l+m+2*o)+c}else m=s,l=Math.max(0,-(r*m+A)),f=-l*l+m*(m+2*o)+c;else m=-s,l=Math.max(0,-(r*m+A)),f=-l*l+m*(m+2*o)+c;else m<=-u?(l=Math.max(0,-(-r*s+A)),m=l>0?-s:Math.min(Math.max(-s,-o),s),f=-l*l+m*(m+2*o)+c):m<=u?(l=0,m=Math.min(Math.max(-s,-o),s),f=m*(m+2*o)+c):(l=Math.max(0,-(r*s+A)),m=l>0?s:Math.min(Math.max(-s,-o),s),f=-l*l+m*(m+2*o)+c);else m=r>0?-s:s,l=Math.max(0,-(r*m+A)),f=-l*l+m*(m+2*o)+c;return i&&i.copy(this.origin).addScaledVector(this.direction,l),a&&a.copy(CA).addScaledVector(Xa,m),f}intersectSphere(e,t){pi.subVectors(e.center,this.origin);let i=pi.dot(this.direction),a=pi.dot(pi)-i*i,s=e.radius*e.radius;if(a>s)return null;let r=Math.sqrt(s-a),A=i-r,o=i+r;return o<0?null:A<0?this.at(o,t):this.at(A,t)}intersectsSphere(e){return e.radius<0?!1:this.distanceSqToPoint(e.center)<=e.radius*e.radius}distanceToPlane(e){let t=e.normal.dot(this.direction);if(t===0)return e.distanceToPoint(this.origin)===0?0:null;let i=-(this.origin.dot(e.normal)+e.constant)/t;return i>=0?i:null}intersectPlane(e,t){let i=this.distanceToPlane(e);return i===null?null:this.at(i,t)}intersectsPlane(e){let t=e.distanceToPoint(this.origin);return t===0||e.normal.dot(this.direction)*t<0}intersectBox(e,t){let i,a,s,r,A,o,c=1/this.direction.x,h=1/this.direction.y,l=1/this.direction.z,m=this.origin;return c>=0?(i=(e.min.x-m.x)*c,a=(e.max.x-m.x)*c):(i=(e.max.x-m.x)*c,a=(e.min.x-m.x)*c),h>=0?(s=(e.min.y-m.y)*h,r=(e.max.y-m.y)*h):(s=(e.max.y-m.y)*h,r=(e.min.y-m.y)*h),i>r||s>a||((s>i||isNaN(i))&&(i=s),(r<a||isNaN(a))&&(a=r),l>=0?(A=(e.min.z-m.z)*l,o=(e.max.z-m.z)*l):(A=(e.max.z-m.z)*l,o=(e.min.z-m.z)*l),i>o||A>a)||((A>i||i!==i)&&(i=A),(o<a||a!==a)&&(a=o),a<0)?null:this.at(i>=0?i:a,t)}intersectsBox(e){return this.intersectBox(e,pi)!==null}intersectTriangle(e,t,i,a,s){yA.subVectors(t,e),Za.subVectors(i,e),BA.crossVectors(yA,Za);let r=this.direction.dot(BA),A;if(r>0){if(a)return null;A=1}else if(r<0)A=-1,r=-r;else return null;_i.subVectors(this.origin,e);let o=A*this.direction.dot(Za.crossVectors(_i,Za));if(o<0)return null;let c=A*this.direction.dot(yA.cross(_i));if(c<0||o+c>r)return null;let h=-A*_i.dot(BA);return h<0?null:this.at(h/r,s)}applyMatrix4(e){return this.origin.applyMatrix4(e),this.direction.transformDirection(e),this}equals(e){return e.origin.equals(this.origin)&&e.direction.equals(this.direction)}clone(){return new this.constructor().copy(this)}},Ke=class n{constructor(e,t,i,a,s,r,A,o,c,h,l,m,f,u,p,g){n.prototype.isMatrix4=!0,this.elements=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],e!==void 0&&this.set(e,t,i,a,s,r,A,o,c,h,l,m,f,u,p,g)}set(e,t,i,a,s,r,A,o,c,h,l,m,f,u,p,g){let d=this.elements;return d[0]=e,d[4]=t,d[8]=i,d[12]=a,d[1]=s,d[5]=r,d[9]=A,d[13]=o,d[2]=c,d[6]=h,d[10]=l,d[14]=m,d[3]=f,d[7]=u,d[11]=p,d[15]=g,this}identity(){return this.set(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1),this}clone(){return new n().fromArray(this.elements)}copy(e){let t=this.elements,i=e.elements;return t[0]=i[0],t[1]=i[1],t[2]=i[2],t[3]=i[3],t[4]=i[4],t[5]=i[5],t[6]=i[6],t[7]=i[7],t[8]=i[8],t[9]=i[9],t[10]=i[10],t[11]=i[11],t[12]=i[12],t[13]=i[13],t[14]=i[14],t[15]=i[15],this}copyPosition(e){let t=this.elements,i=e.elements;return t[12]=i[12],t[13]=i[13],t[14]=i[14],this}setFromMatrix3(e){let t=e.elements;return this.set(t[0],t[3],t[6],0,t[1],t[4],t[7],0,t[2],t[5],t[8],0,0,0,0,1),this}extractBasis(e,t,i){return e.setFromMatrixColumn(this,0),t.setFromMatrixColumn(this,1),i.setFromMatrixColumn(this,2),this}makeBasis(e,t,i){return this.set(e.x,t.x,i.x,0,e.y,t.y,i.y,0,e.z,t.z,i.z,0,0,0,0,1),this}extractRotation(e){let t=this.elements,i=e.elements,a=1/un.setFromMatrixColumn(e,0).length(),s=1/un.setFromMatrixColumn(e,1).length(),r=1/un.setFromMatrixColumn(e,2).length();return t[0]=i[0]*a,t[1]=i[1]*a,t[2]=i[2]*a,t[3]=0,t[4]=i[4]*s,t[5]=i[5]*s,t[6]=i[6]*s,t[7]=0,t[8]=i[8]*r,t[9]=i[9]*r,t[10]=i[10]*r,t[11]=0,t[12]=0,t[13]=0,t[14]=0,t[15]=1,this}makeRotationFromEuler(e){let t=this.elements,i=e.x,a=e.y,s=e.z,r=Math.cos(i),A=Math.sin(i),o=Math.cos(a),c=Math.sin(a),h=Math.cos(s),l=Math.sin(s);if(e.order==="XYZ"){let m=r*h,f=r*l,u=A*h,p=A*l;t[0]=o*h,t[4]=-o*l,t[8]=c,t[1]=f+u*c,t[5]=m-p*c,t[9]=-A*o,t[2]=p-m*c,t[6]=u+f*c,t[10]=r*o}else if(e.order==="YXZ"){let m=o*h,f=o*l,u=c*h,p=c*l;t[0]=m+p*A,t[4]=u*A-f,t[8]=r*c,t[1]=r*l,t[5]=r*h,t[9]=-A,t[2]=f*A-u,t[6]=p+m*A,t[10]=r*o}else if(e.order==="ZXY"){let m=o*h,f=o*l,u=c*h,p=c*l;t[0]=m-p*A,t[4]=-r*l,t[8]=u+f*A,t[1]=f+u*A,t[5]=r*h,t[9]=p-m*A,t[2]=-r*c,t[6]=A,t[10]=r*o}else if(e.order==="ZYX"){let m=r*h,f=r*l,u=A*h,p=A*l;t[0]=o*h,t[4]=u*c-f,t[8]=m*c+p,t[1]=o*l,t[5]=p*c+m,t[9]=f*c-u,t[2]=-c,t[6]=A*o,t[10]=r*o}else if(e.order==="YZX"){let m=r*o,f=r*c,u=A*o,p=A*c;t[0]=o*h,t[4]=p-m*l,t[8]=u*l+f,t[1]=l,t[5]=r*h,t[9]=-A*h,t[2]=-c*h,t[6]=f*l+u,t[10]=m-p*l}else if(e.order==="XZY"){let m=r*o,f=r*c,u=A*o,p=A*c;t[0]=o*h,t[4]=-l,t[8]=c*h,t[1]=m*l+p,t[5]=r*h,t[9]=f*l-u,t[2]=u*l-f,t[6]=A*h,t[10]=p*l+m}return t[3]=0,t[7]=0,t[11]=0,t[12]=0,t[13]=0,t[14]=0,t[15]=1,this}makeRotationFromQuaternion(e){return this.compose(Bd,e,xd)}lookAt(e,t,i){let a=this.elements;return Ut.subVectors(e,t),Ut.lengthSq()===0&&(Ut.z=1),Ut.normalize(),Di.crossVectors(i,Ut),Di.lengthSq()===0&&(Math.abs(i.z)===1?Ut.x+=1e-4:Ut.z+=1e-4,Ut.normalize(),Di.crossVectors(i,Ut)),Di.normalize(),$a.crossVectors(Ut,Di),a[0]=Di.x,a[4]=$a.x,a[8]=Ut.x,a[1]=Di.y,a[5]=$a.y,a[9]=Ut.y,a[2]=Di.z,a[6]=$a.z,a[10]=Ut.z,this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,t){let i=e.elements,a=t.elements,s=this.elements,r=i[0],A=i[4],o=i[8],c=i[12],h=i[1],l=i[5],m=i[9],f=i[13],u=i[2],p=i[6],g=i[10],d=i[14],b=i[3],E=i[7],I=i[11],C=i[15],x=a[0],v=a[4],_=a[8],M=a[12],B=a[1],D=a[5],R=a[9],P=a[13],G=a[2],O=a[6],k=a[10],K=a[14],H=a[3],ee=a[7],oe=a[11],le=a[15];return s[0]=r*x+A*B+o*G+c*H,s[4]=r*v+A*D+o*O+c*ee,s[8]=r*_+A*R+o*k+c*oe,s[12]=r*M+A*P+o*K+c*le,s[1]=h*x+l*B+m*G+f*H,s[5]=h*v+l*D+m*O+f*ee,s[9]=h*_+l*R+m*k+f*oe,s[13]=h*M+l*P+m*K+f*le,s[2]=u*x+p*B+g*G+d*H,s[6]=u*v+p*D+g*O+d*ee,s[10]=u*_+p*R+g*k+d*oe,s[14]=u*M+p*P+g*K+d*le,s[3]=b*x+E*B+I*G+C*H,s[7]=b*v+E*D+I*O+C*ee,s[11]=b*_+E*R+I*k+C*oe,s[15]=b*M+E*P+I*K+C*le,this}multiplyScalar(e){let t=this.elements;return t[0]*=e,t[4]*=e,t[8]*=e,t[12]*=e,t[1]*=e,t[5]*=e,t[9]*=e,t[13]*=e,t[2]*=e,t[6]*=e,t[10]*=e,t[14]*=e,t[3]*=e,t[7]*=e,t[11]*=e,t[15]*=e,this}determinant(){let e=this.elements,t=e[0],i=e[4],a=e[8],s=e[12],r=e[1],A=e[5],o=e[9],c=e[13],h=e[2],l=e[6],m=e[10],f=e[14],u=e[3],p=e[7],g=e[11],d=e[15];return u*(+s*o*l-a*c*l-s*A*m+i*c*m+a*A*f-i*o*f)+p*(+t*o*f-t*c*m+s*r*m-a*r*f+a*c*h-s*o*h)+g*(+t*c*l-t*A*f-s*r*l+i*r*f+s*A*h-i*c*h)+d*(-a*A*h-t*o*l+t*A*m+a*r*l-i*r*m+i*o*h)}transpose(){let e=this.elements,t;return t=e[1],e[1]=e[4],e[4]=t,t=e[2],e[2]=e[8],e[8]=t,t=e[6],e[6]=e[9],e[9]=t,t=e[3],e[3]=e[12],e[12]=t,t=e[7],e[7]=e[13],e[13]=t,t=e[11],e[11]=e[14],e[14]=t,this}setPosition(e,t,i){let a=this.elements;return e.isVector3?(a[12]=e.x,a[13]=e.y,a[14]=e.z):(a[12]=e,a[13]=t,a[14]=i),this}invert(){let e=this.elements,t=e[0],i=e[1],a=e[2],s=e[3],r=e[4],A=e[5],o=e[6],c=e[7],h=e[8],l=e[9],m=e[10],f=e[11],u=e[12],p=e[13],g=e[14],d=e[15],b=l*g*c-p*m*c+p*o*f-A*g*f-l*o*d+A*m*d,E=u*m*c-h*g*c-u*o*f+r*g*f+h*o*d-r*m*d,I=h*p*c-u*l*c+u*A*f-r*p*f-h*A*d+r*l*d,C=u*l*o-h*p*o-u*A*m+r*p*m+h*A*g-r*l*g,x=t*b+i*E+a*I+s*C;if(x===0)return this.set(0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0);let v=1/x;return e[0]=b*v,e[1]=(p*m*s-l*g*s-p*a*f+i*g*f+l*a*d-i*m*d)*v,e[2]=(A*g*s-p*o*s+p*a*c-i*g*c-A*a*d+i*o*d)*v,e[3]=(l*o*s-A*m*s-l*a*c+i*m*c+A*a*f-i*o*f)*v,e[4]=E*v,e[5]=(h*g*s-u*m*s+u*a*f-t*g*f-h*a*d+t*m*d)*v,e[6]=(u*o*s-r*g*s-u*a*c+t*g*c+r*a*d-t*o*d)*v,e[7]=(r*m*s-h*o*s+h*a*c-t*m*c-r*a*f+t*o*f)*v,e[8]=I*v,e[9]=(u*l*s-h*p*s-u*i*f+t*p*f+h*i*d-t*l*d)*v,e[10]=(r*p*s-u*A*s+u*i*c-t*p*c-r*i*d+t*A*d)*v,e[11]=(h*A*s-r*l*s-h*i*c+t*l*c+r*i*f-t*A*f)*v,e[12]=C*v,e[13]=(h*p*a-u*l*a+u*i*m-t*p*m-h*i*g+t*l*g)*v,e[14]=(u*A*a-r*p*a-u*i*o+t*p*o+r*i*g-t*A*g)*v,e[15]=(r*l*a-h*A*a+h*i*o-t*l*o-r*i*m+t*A*m)*v,this}scale(e){let t=this.elements,i=e.x,a=e.y,s=e.z;return t[0]*=i,t[4]*=a,t[8]*=s,t[1]*=i,t[5]*=a,t[9]*=s,t[2]*=i,t[6]*=a,t[10]*=s,t[3]*=i,t[7]*=a,t[11]*=s,this}getMaxScaleOnAxis(){let e=this.elements,t=e[0]*e[0]+e[1]*e[1]+e[2]*e[2],i=e[4]*e[4]+e[5]*e[5]+e[6]*e[6],a=e[8]*e[8]+e[9]*e[9]+e[10]*e[10];return Math.sqrt(Math.max(t,i,a))}makeTranslation(e,t,i){return e.isVector3?this.set(1,0,0,e.x,0,1,0,e.y,0,0,1,e.z,0,0,0,1):this.set(1,0,0,e,0,1,0,t,0,0,1,i,0,0,0,1),this}makeRotationX(e){let t=Math.cos(e),i=Math.sin(e);return this.set(1,0,0,0,0,t,-i,0,0,i,t,0,0,0,0,1),this}makeRotationY(e){let t=Math.cos(e),i=Math.sin(e);return this.set(t,0,i,0,0,1,0,0,-i,0,t,0,0,0,0,1),this}makeRotationZ(e){let t=Math.cos(e),i=Math.sin(e);return this.set(t,-i,0,0,i,t,0,0,0,0,1,0,0,0,0,1),this}makeRotationAxis(e,t){let i=Math.cos(t),a=Math.sin(t),s=1-i,r=e.x,A=e.y,o=e.z,c=s*r,h=s*A;return this.set(c*r+i,c*A-a*o,c*o+a*A,0,c*A+a*o,h*A+i,h*o-a*r,0,c*o-a*A,h*o+a*r,s*o*o+i,0,0,0,0,1),this}makeScale(e,t,i){return this.set(e,0,0,0,0,t,0,0,0,0,i,0,0,0,0,1),this}makeShear(e,t,i,a,s,r){return this.set(1,i,s,0,e,1,r,0,t,a,1,0,0,0,0,1),this}compose(e,t,i){let a=this.elements,s=t._x,r=t._y,A=t._z,o=t._w,c=s+s,h=r+r,l=A+A,m=s*c,f=s*h,u=s*l,p=r*h,g=r*l,d=A*l,b=o*c,E=o*h,I=o*l,C=i.x,x=i.y,v=i.z;return a[0]=(1-(p+d))*C,a[1]=(f+I)*C,a[2]=(u-E)*C,a[3]=0,a[4]=(f-I)*x,a[5]=(1-(m+d))*x,a[6]=(g+b)*x,a[7]=0,a[8]=(u+E)*v,a[9]=(g-b)*v,a[10]=(1-(m+p))*v,a[11]=0,a[12]=e.x,a[13]=e.y,a[14]=e.z,a[15]=1,this}decompose(e,t,i){let a=this.elements,s=un.set(a[0],a[1],a[2]).length(),r=un.set(a[4],a[5],a[6]).length(),A=un.set(a[8],a[9],a[10]).length();this.determinant()<0&&(s=-s),e.x=a[12],e.y=a[13],e.z=a[14],Kt.copy(this);let c=1/s,h=1/r,l=1/A;return Kt.elements[0]*=c,Kt.elements[1]*=c,Kt.elements[2]*=c,Kt.elements[4]*=h,Kt.elements[5]*=h,Kt.elements[6]*=h,Kt.elements[8]*=l,Kt.elements[9]*=l,Kt.elements[10]*=l,t.setFromRotationMatrix(Kt),i.x=s,i.y=r,i.z=A,this}makePerspective(e,t,i,a,s,r,A=Xt,o=!1){let c=this.elements,h=2*s/(t-e),l=2*s/(i-a),m=(t+e)/(t-e),f=(i+a)/(i-a),u,p;if(o)u=s/(r-s),p=r*s/(r-s);else if(A===Xt)u=-(r+s)/(r-s),p=-2*r*s/(r-s);else if(A===ha)u=-r/(r-s),p=-r*s/(r-s);else throw new Error("THREE.Matrix4.makePerspective(): Invalid coordinate system: "+A);return c[0]=h,c[4]=0,c[8]=m,c[12]=0,c[1]=0,c[5]=l,c[9]=f,c[13]=0,c[2]=0,c[6]=0,c[10]=u,c[14]=p,c[3]=0,c[7]=0,c[11]=-1,c[15]=0,this}makeOrthographic(e,t,i,a,s,r,A=Xt,o=!1){let c=this.elements,h=2/(t-e),l=2/(i-a),m=-(t+e)/(t-e),f=-(i+a)/(i-a),u,p;if(o)u=1/(r-s),p=r/(r-s);else if(A===Xt)u=-2/(r-s),p=-(r+s)/(r-s);else if(A===ha)u=-1/(r-s),p=-s/(r-s);else throw new Error("THREE.Matrix4.makeOrthographic(): Invalid coordinate system: "+A);return c[0]=h,c[4]=0,c[8]=0,c[12]=m,c[1]=0,c[5]=l,c[9]=0,c[13]=f,c[2]=0,c[6]=0,c[10]=u,c[14]=p,c[3]=0,c[7]=0,c[11]=0,c[15]=1,this}equals(e){let t=this.elements,i=e.elements;for(let a=0;a<16;a++)if(t[a]!==i[a])return!1;return!0}fromArray(e,t=0){for(let i=0;i<16;i++)this.elements[i]=e[i+t];return this}toArray(e=[],t=0){let i=this.elements;return e[t]=i[0],e[t+1]=i[1],e[t+2]=i[2],e[t+3]=i[3],e[t+4]=i[4],e[t+5]=i[5],e[t+6]=i[6],e[t+7]=i[7],e[t+8]=i[8],e[t+9]=i[9],e[t+10]=i[10],e[t+11]=i[11],e[t+12]=i[12],e[t+13]=i[13],e[t+14]=i[14],e[t+15]=i[15],e}},un=new T,Kt=new Ke,Bd=new T(0,0,0),xd=new T(1,1,1),Di=new T,$a=new T,Ut=new T,Dc=new Ke,Qc=new Bi,zt=class n{constructor(e=0,t=0,i=0,a=n.DEFAULT_ORDER){this.isEuler=!0,this._x=e,this._y=t,this._z=i,this._order=a}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get order(){return this._order}set order(e){this._order=e,this._onChangeCallback()}set(e,t,i,a=this._order){return this._x=e,this._y=t,this._z=i,this._order=a,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._order)}copy(e){return this._x=e._x,this._y=e._y,this._z=e._z,this._order=e._order,this._onChangeCallback(),this}setFromRotationMatrix(e,t=this._order,i=!0){let a=e.elements,s=a[0],r=a[4],A=a[8],o=a[1],c=a[5],h=a[9],l=a[2],m=a[6],f=a[10];switch(t){case"XYZ":this._y=Math.asin(je(A,-1,1)),Math.abs(A)<.9999999?(this._x=Math.atan2(-h,f),this._z=Math.atan2(-r,s)):(this._x=Math.atan2(m,c),this._z=0);break;case"YXZ":this._x=Math.asin(-je(h,-1,1)),Math.abs(h)<.9999999?(this._y=Math.atan2(A,f),this._z=Math.atan2(o,c)):(this._y=Math.atan2(-l,s),this._z=0);break;case"ZXY":this._x=Math.asin(je(m,-1,1)),Math.abs(m)<.9999999?(this._y=Math.atan2(-l,f),this._z=Math.atan2(-r,c)):(this._y=0,this._z=Math.atan2(o,s));break;case"ZYX":this._y=Math.asin(-je(l,-1,1)),Math.abs(l)<.9999999?(this._x=Math.atan2(m,f),this._z=Math.atan2(o,s)):(this._x=0,this._z=Math.atan2(-r,c));break;case"YZX":this._z=Math.asin(je(o,-1,1)),Math.abs(o)<.9999999?(this._x=Math.atan2(-h,c),this._y=Math.atan2(-l,s)):(this._x=0,this._y=Math.atan2(A,f));break;case"XZY":this._z=Math.asin(-je(r,-1,1)),Math.abs(r)<.9999999?(this._x=Math.atan2(m,c),this._y=Math.atan2(A,s)):(this._x=Math.atan2(-h,f),this._y=0);break;default:console.warn("THREE.Euler: .setFromRotationMatrix() encountered an unknown order: "+t)}return this._order=t,i===!0&&this._onChangeCallback(),this}setFromQuaternion(e,t,i){return Dc.makeRotationFromQuaternion(e),this.setFromRotationMatrix(Dc,t,i)}setFromVector3(e,t=this._order){return this.set(e.x,e.y,e.z,t)}reorder(e){return Qc.setFromEuler(this),this.setFromQuaternion(Qc,e)}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._order===this._order}fromArray(e){return this._x=e[0],this._y=e[1],this._z=e[2],e[3]!==void 0&&(this._order=e[3]),this._onChangeCallback(),this}toArray(e=[],t=0){return e[t]=this._x,e[t+1]=this._y,e[t+2]=this._z,e[t+3]=this._order,e}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._order}};zt.DEFAULT_ORDER="XYZ";var Tn=class{constructor(){this.mask=1}set(e){this.mask=(1<<e|0)>>>0}enable(e){this.mask|=1<<e|0}enableAll(){this.mask=-1}toggle(e){this.mask^=1<<e|0}disable(e){this.mask&=~(1<<e|0)}disableAll(){this.mask=0}test(e){return(this.mask&e.mask)!==0}isEnabled(e){return(this.mask&(1<<e|0))!==0}},Md=0,Tc=new T,gn=new Bi,mi=new Ke,es=new T,Jn=new T,Sd=new T,vd=new Bi,Rc=new T(1,0,0),Fc=new T(0,1,0),Uc=new T(0,0,1),Nc={type:"added"},wd={type:"removed"},pn={type:"childadded",child:null},xA={type:"childremoved",child:null},gt=class n extends Ai{constructor(){super(),this.isObject3D=!0,Object.defineProperty(this,"id",{value:Md++}),this.uuid=ri(),this.name="",this.type="Object3D",this.parent=null,this.children=[],this.up=n.DEFAULT_UP.clone();let e=new T,t=new zt,i=new Bi,a=new T(1,1,1);function s(){i.setFromEuler(t,!1)}function r(){t.setFromQuaternion(i,void 0,!1)}t._onChange(s),i._onChange(r),Object.defineProperties(this,{position:{configurable:!0,enumerable:!0,value:e},rotation:{configurable:!0,enumerable:!0,value:t},quaternion:{configurable:!0,enumerable:!0,value:i},scale:{configurable:!0,enumerable:!0,value:a},modelViewMatrix:{value:new Ke},normalMatrix:{value:new ze}}),this.matrix=new Ke,this.matrixWorld=new Ke,this.matrixAutoUpdate=n.DEFAULT_MATRIX_AUTO_UPDATE,this.matrixWorldAutoUpdate=n.DEFAULT_MATRIX_WORLD_AUTO_UPDATE,this.matrixWorldNeedsUpdate=!1,this.layers=new Tn,this.visible=!0,this.castShadow=!1,this.receiveShadow=!1,this.frustumCulled=!0,this.renderOrder=0,this.animations=[],this.customDepthMaterial=void 0,this.customDistanceMaterial=void 0,this.userData={}}onBeforeShadow(){}onAfterShadow(){}onBeforeRender(){}onAfterRender(){}applyMatrix4(e){this.matrixAutoUpdate&&this.updateMatrix(),this.matrix.premultiply(e),this.matrix.decompose(this.position,this.quaternion,this.scale)}applyQuaternion(e){return this.quaternion.premultiply(e),this}setRotationFromAxisAngle(e,t){this.quaternion.setFromAxisAngle(e,t)}setRotationFromEuler(e){this.quaternion.setFromEuler(e,!0)}setRotationFromMatrix(e){this.quaternion.setFromRotationMatrix(e)}setRotationFromQuaternion(e){this.quaternion.copy(e)}rotateOnAxis(e,t){return gn.setFromAxisAngle(e,t),this.quaternion.multiply(gn),this}rotateOnWorldAxis(e,t){return gn.setFromAxisAngle(e,t),this.quaternion.premultiply(gn),this}rotateX(e){return this.rotateOnAxis(Rc,e)}rotateY(e){return this.rotateOnAxis(Fc,e)}rotateZ(e){return this.rotateOnAxis(Uc,e)}translateOnAxis(e,t){return Tc.copy(e).applyQuaternion(this.quaternion),this.position.add(Tc.multiplyScalar(t)),this}translateX(e){return this.translateOnAxis(Rc,e)}translateY(e){return this.translateOnAxis(Fc,e)}translateZ(e){return this.translateOnAxis(Uc,e)}localToWorld(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(this.matrixWorld)}worldToLocal(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(mi.copy(this.matrixWorld).invert())}lookAt(e,t,i){e.isVector3?es.copy(e):es.set(e,t,i);let a=this.parent;this.updateWorldMatrix(!0,!1),Jn.setFromMatrixPosition(this.matrixWorld),this.isCamera||this.isLight?mi.lookAt(Jn,es,this.up):mi.lookAt(es,Jn,this.up),this.quaternion.setFromRotationMatrix(mi),a&&(mi.extractRotation(a.matrixWorld),gn.setFromRotationMatrix(mi),this.quaternion.premultiply(gn.invert()))}add(e){if(arguments.length>1){for(let t=0;t<arguments.length;t++)this.add(arguments[t]);return this}return e===this?(console.error("THREE.Object3D.add: object can't be added as a child of itself.",e),this):(e&&e.isObject3D?(e.removeFromParent(),e.parent=this,this.children.push(e),e.dispatchEvent(Nc),pn.child=e,this.dispatchEvent(pn),pn.child=null):console.error("THREE.Object3D.add: object not an instance of THREE.Object3D.",e),this)}remove(e){if(arguments.length>1){for(let i=0;i<arguments.length;i++)this.remove(arguments[i]);return this}let t=this.children.indexOf(e);return t!==-1&&(e.parent=null,this.children.splice(t,1),e.dispatchEvent(wd),xA.child=e,this.dispatchEvent(xA),xA.child=null),this}removeFromParent(){let e=this.parent;return e!==null&&e.remove(this),this}clear(){return this.remove(...this.children)}attach(e){return this.updateWorldMatrix(!0,!1),mi.copy(this.matrixWorld).invert(),e.parent!==null&&(e.parent.updateWorldMatrix(!0,!1),mi.multiply(e.parent.matrixWorld)),e.applyMatrix4(mi),e.removeFromParent(),e.parent=this,this.children.push(e),e.updateWorldMatrix(!1,!0),e.dispatchEvent(Nc),pn.child=e,this.dispatchEvent(pn),pn.child=null,this}getObjectById(e){return this.getObjectByProperty("id",e)}getObjectByName(e){return this.getObjectByProperty("name",e)}getObjectByProperty(e,t){if(this[e]===t)return this;for(let i=0,a=this.children.length;i<a;i++){let r=this.children[i].getObjectByProperty(e,t);if(r!==void 0)return r}}getObjectsByProperty(e,t,i=[]){this[e]===t&&i.push(this);let a=this.children;for(let s=0,r=a.length;s<r;s++)a[s].getObjectsByProperty(e,t,i);return i}getWorldPosition(e){return this.updateWorldMatrix(!0,!1),e.setFromMatrixPosition(this.matrixWorld)}getWorldQuaternion(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(Jn,e,Sd),e}getWorldScale(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(Jn,vd,e),e}getWorldDirection(e){this.updateWorldMatrix(!0,!1);let t=this.matrixWorld.elements;return e.set(t[8],t[9],t[10]).normalize()}raycast(){}traverse(e){e(this);let t=this.children;for(let i=0,a=t.length;i<a;i++)t[i].traverse(e)}traverseVisible(e){if(this.visible===!1)return;e(this);let t=this.children;for(let i=0,a=t.length;i<a;i++)t[i].traverseVisible(e)}traverseAncestors(e){let t=this.parent;t!==null&&(e(t),t.traverseAncestors(e))}updateMatrix(){this.matrix.compose(this.position,this.quaternion,this.scale),this.matrixWorldNeedsUpdate=!0}updateMatrixWorld(e){this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||e)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,e=!0);let t=this.children;for(let i=0,a=t.length;i<a;i++)t[i].updateMatrixWorld(e)}updateWorldMatrix(e,t){let i=this.parent;if(e===!0&&i!==null&&i.updateWorldMatrix(!0,!1),this.matrixAutoUpdate&&this.updateMatrix(),this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),t===!0){let a=this.children;for(let s=0,r=a.length;s<r;s++)a[s].updateWorldMatrix(!1,!0)}}toJSON(e){let t=e===void 0||typeof e=="string",i={};t&&(e={geometries:{},materials:{},textures:{},images:{},shapes:{},skeletons:{},animations:{},nodes:{}},i.metadata={version:4.7,type:"Object",generator:"Object3D.toJSON"});let a={};a.uuid=this.uuid,a.type=this.type,this.name!==""&&(a.name=this.name),this.castShadow===!0&&(a.castShadow=!0),this.receiveShadow===!0&&(a.receiveShadow=!0),this.visible===!1&&(a.visible=!1),this.frustumCulled===!1&&(a.frustumCulled=!1),this.renderOrder!==0&&(a.renderOrder=this.renderOrder),Object.keys(this.userData).length>0&&(a.userData=this.userData),a.layers=this.layers.mask,a.matrix=this.matrix.toArray(),a.up=this.up.toArray(),this.matrixAutoUpdate===!1&&(a.matrixAutoUpdate=!1),this.isInstancedMesh&&(a.type="InstancedMesh",a.count=this.count,a.instanceMatrix=this.instanceMatrix.toJSON(),this.instanceColor!==null&&(a.instanceColor=this.instanceColor.toJSON())),this.isBatchedMesh&&(a.type="BatchedMesh",a.perObjectFrustumCulled=this.perObjectFrustumCulled,a.sortObjects=this.sortObjects,a.drawRanges=this._drawRanges,a.reservedRanges=this._reservedRanges,a.geometryInfo=this._geometryInfo.map(A=>({...A,boundingBox:A.boundingBox?A.boundingBox.toJSON():void 0,boundingSphere:A.boundingSphere?A.boundingSphere.toJSON():void 0})),a.instanceInfo=this._instanceInfo.map(A=>({...A})),a.availableInstanceIds=this._availableInstanceIds.slice(),a.availableGeometryIds=this._availableGeometryIds.slice(),a.nextIndexStart=this._nextIndexStart,a.nextVertexStart=this._nextVertexStart,a.geometryCount=this._geometryCount,a.maxInstanceCount=this._maxInstanceCount,a.maxVertexCount=this._maxVertexCount,a.maxIndexCount=this._maxIndexCount,a.geometryInitialized=this._geometryInitialized,a.matricesTexture=this._matricesTexture.toJSON(e),a.indirectTexture=this._indirectTexture.toJSON(e),this._colorsTexture!==null&&(a.colorsTexture=this._colorsTexture.toJSON(e)),this.boundingSphere!==null&&(a.boundingSphere=this.boundingSphere.toJSON()),this.boundingBox!==null&&(a.boundingBox=this.boundingBox.toJSON()));function s(A,o){return A[o.uuid]===void 0&&(A[o.uuid]=o.toJSON(e)),o.uuid}if(this.isScene)this.background&&(this.background.isColor?a.background=this.background.toJSON():this.background.isTexture&&(a.background=this.background.toJSON(e).uuid)),this.environment&&this.environment.isTexture&&this.environment.isRenderTargetTexture!==!0&&(a.environment=this.environment.toJSON(e).uuid);else if(this.isMesh||this.isLine||this.isPoints){a.geometry=s(e.geometries,this.geometry);let A=this.geometry.parameters;if(A!==void 0&&A.shapes!==void 0){let o=A.shapes;if(Array.isArray(o))for(let c=0,h=o.length;c<h;c++){let l=o[c];s(e.shapes,l)}else s(e.shapes,o)}}if(this.isSkinnedMesh&&(a.bindMode=this.bindMode,a.bindMatrix=this.bindMatrix.toArray(),this.skeleton!==void 0&&(s(e.skeletons,this.skeleton),a.skeleton=this.skeleton.uuid)),this.material!==void 0)if(Array.isArray(this.material)){let A=[];for(let o=0,c=this.material.length;o<c;o++)A.push(s(e.materials,this.material[o]));a.material=A}else a.material=s(e.materials,this.material);if(this.children.length>0){a.children=[];for(let A=0;A<this.children.length;A++)a.children.push(this.children[A].toJSON(e).object)}if(this.animations.length>0){a.animations=[];for(let A=0;A<this.animations.length;A++){let o=this.animations[A];a.animations.push(s(e.animations,o))}}if(t){let A=r(e.geometries),o=r(e.materials),c=r(e.textures),h=r(e.images),l=r(e.shapes),m=r(e.skeletons),f=r(e.animations),u=r(e.nodes);A.length>0&&(i.geometries=A),o.length>0&&(i.materials=o),c.length>0&&(i.textures=c),h.length>0&&(i.images=h),l.length>0&&(i.shapes=l),m.length>0&&(i.skeletons=m),f.length>0&&(i.animations=f),u.length>0&&(i.nodes=u)}return i.object=a,i;function r(A){let o=[];for(let c in A){let h=A[c];delete h.metadata,o.push(h)}return o}}clone(e){return new this.constructor().copy(this,e)}copy(e,t=!0){if(this.name=e.name,this.up.copy(e.up),this.position.copy(e.position),this.rotation.order=e.rotation.order,this.quaternion.copy(e.quaternion),this.scale.copy(e.scale),this.matrix.copy(e.matrix),this.matrixWorld.copy(e.matrixWorld),this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrixWorldAutoUpdate=e.matrixWorldAutoUpdate,this.matrixWorldNeedsUpdate=e.matrixWorldNeedsUpdate,this.layers.mask=e.layers.mask,this.visible=e.visible,this.castShadow=e.castShadow,this.receiveShadow=e.receiveShadow,this.frustumCulled=e.frustumCulled,this.renderOrder=e.renderOrder,this.animations=e.animations.slice(),this.userData=JSON.parse(JSON.stringify(e.userData)),t===!0)for(let i=0;i<e.children.length;i++){let a=e.children[i];this.add(a.clone())}return this}};gt.DEFAULT_UP=new T(0,1,0);gt.DEFAULT_MATRIX_AUTO_UPDATE=!0;gt.DEFAULT_MATRIX_WORLD_AUTO_UPDATE=!0;var Jt=new T,bi=new T,MA=new T,Ii=new T,mn=new T,bn=new T,Pc=new T,SA=new T,vA=new T,wA=new T,_A=new lt,DA=new lt,QA=new lt,Ei=class n{constructor(e=new T,t=new T,i=new T){this.a=e,this.b=t,this.c=i}static getNormal(e,t,i,a){a.subVectors(i,t),Jt.subVectors(e,t),a.cross(Jt);let s=a.lengthSq();return s>0?a.multiplyScalar(1/Math.sqrt(s)):a.set(0,0,0)}static getBarycoord(e,t,i,a,s){Jt.subVectors(a,t),bi.subVectors(i,t),MA.subVectors(e,t);let r=Jt.dot(Jt),A=Jt.dot(bi),o=Jt.dot(MA),c=bi.dot(bi),h=bi.dot(MA),l=r*c-A*A;if(l===0)return s.set(0,0,0),null;let m=1/l,f=(c*o-A*h)*m,u=(r*h-A*o)*m;return s.set(1-f-u,u,f)}static containsPoint(e,t,i,a){return this.getBarycoord(e,t,i,a,Ii)===null?!1:Ii.x>=0&&Ii.y>=0&&Ii.x+Ii.y<=1}static getInterpolation(e,t,i,a,s,r,A,o){return this.getBarycoord(e,t,i,a,Ii)===null?(o.x=0,o.y=0,"z"in o&&(o.z=0),"w"in o&&(o.w=0),null):(o.setScalar(0),o.addScaledVector(s,Ii.x),o.addScaledVector(r,Ii.y),o.addScaledVector(A,Ii.z),o)}static getInterpolatedAttribute(e,t,i,a,s,r){return _A.setScalar(0),DA.setScalar(0),QA.setScalar(0),_A.fromBufferAttribute(e,t),DA.fromBufferAttribute(e,i),QA.fromBufferAttribute(e,a),r.setScalar(0),r.addScaledVector(_A,s.x),r.addScaledVector(DA,s.y),r.addScaledVector(QA,s.z),r}static isFrontFacing(e,t,i,a){return Jt.subVectors(i,t),bi.subVectors(e,t),Jt.cross(bi).dot(a)<0}set(e,t,i){return this.a.copy(e),this.b.copy(t),this.c.copy(i),this}setFromPointsAndIndices(e,t,i,a){return this.a.copy(e[t]),this.b.copy(e[i]),this.c.copy(e[a]),this}setFromAttributeAndIndices(e,t,i,a){return this.a.fromBufferAttribute(e,t),this.b.fromBufferAttribute(e,i),this.c.fromBufferAttribute(e,a),this}clone(){return new this.constructor().copy(this)}copy(e){return this.a.copy(e.a),this.b.copy(e.b),this.c.copy(e.c),this}getArea(){return Jt.subVectors(this.c,this.b),bi.subVectors(this.a,this.b),Jt.cross(bi).length()*.5}getMidpoint(e){return e.addVectors(this.a,this.b).add(this.c).multiplyScalar(1/3)}getNormal(e){return n.getNormal(this.a,this.b,this.c,e)}getPlane(e){return e.setFromCoplanarPoints(this.a,this.b,this.c)}getBarycoord(e,t){return n.getBarycoord(e,this.a,this.b,this.c,t)}getInterpolation(e,t,i,a,s){return n.getInterpolation(e,this.a,this.b,this.c,t,i,a,s)}containsPoint(e){return n.containsPoint(e,this.a,this.b,this.c)}isFrontFacing(e){return n.isFrontFacing(this.a,this.b,this.c,e)}intersectsBox(e){return e.intersectsTriangle(this)}closestPointToPoint(e,t){let i=this.a,a=this.b,s=this.c,r,A;mn.subVectors(a,i),bn.subVectors(s,i),SA.subVectors(e,i);let o=mn.dot(SA),c=bn.dot(SA);if(o<=0&&c<=0)return t.copy(i);vA.subVectors(e,a);let h=mn.dot(vA),l=bn.dot(vA);if(h>=0&&l<=h)return t.copy(a);let m=o*l-h*c;if(m<=0&&o>=0&&h<=0)return r=o/(o-h),t.copy(i).addScaledVector(mn,r);wA.subVectors(e,s);let f=mn.dot(wA),u=bn.dot(wA);if(u>=0&&f<=u)return t.copy(s);let p=f*c-o*u;if(p<=0&&c>=0&&u<=0)return A=c/(c-u),t.copy(i).addScaledVector(bn,A);let g=h*u-f*l;if(g<=0&&l-h>=0&&f-u>=0)return Pc.subVectors(s,a),A=(l-h)/(l-h+(f-u)),t.copy(a).addScaledVector(Pc,A);let d=1/(g+p+m);return r=p*d,A=m*d,t.copy(i).addScaledVector(mn,r).addScaledVector(bn,A)}equals(e){return e.a.equals(this.a)&&e.b.equals(this.b)&&e.c.equals(this.c)}},Yh={aliceblue:15792383,antiquewhite:16444375,aqua:65535,aquamarine:8388564,azure:15794175,beige:16119260,bisque:16770244,black:0,blanchedalmond:16772045,blue:255,blueviolet:9055202,brown:10824234,burlywood:14596231,cadetblue:6266528,chartreuse:8388352,chocolate:13789470,coral:16744272,cornflowerblue:6591981,cornsilk:16775388,crimson:14423100,cyan:65535,darkblue:139,darkcyan:35723,darkgoldenrod:12092939,darkgray:11119017,darkgreen:25600,darkgrey:11119017,darkkhaki:12433259,darkmagenta:9109643,darkolivegreen:5597999,darkorange:16747520,darkorchid:10040012,darkred:9109504,darksalmon:15308410,darkseagreen:9419919,darkslateblue:4734347,darkslategray:3100495,darkslategrey:3100495,darkturquoise:52945,darkviolet:9699539,deeppink:16716947,deepskyblue:49151,dimgray:6908265,dimgrey:6908265,dodgerblue:2003199,firebrick:11674146,floralwhite:16775920,forestgreen:2263842,fuchsia:16711935,gainsboro:14474460,ghostwhite:16316671,gold:16766720,goldenrod:14329120,gray:8421504,green:32768,greenyellow:11403055,grey:8421504,honeydew:15794160,hotpink:16738740,indianred:13458524,indigo:4915330,ivory:16777200,khaki:15787660,lavender:15132410,lavenderblush:16773365,lawngreen:8190976,lemonchiffon:16775885,lightblue:11393254,lightcoral:15761536,lightcyan:14745599,lightgoldenrodyellow:16448210,lightgray:13882323,lightgreen:9498256,lightgrey:13882323,lightpink:16758465,lightsalmon:16752762,lightseagreen:2142890,lightskyblue:8900346,lightslategray:7833753,lightslategrey:7833753,lightsteelblue:11584734,lightyellow:16777184,lime:65280,limegreen:3329330,linen:16445670,magenta:16711935,maroon:8388608,mediumaquamarine:6737322,mediumblue:205,mediumorchid:12211667,mediumpurple:9662683,mediumseagreen:3978097,mediumslateblue:8087790,mediumspringgreen:64154,mediumturquoise:4772300,mediumvioletred:13047173,midnightblue:1644912,mintcream:16121850,mistyrose:16770273,moccasin:16770229,navajowhite:16768685,navy:128,oldlace:16643558,olive:8421376,olivedrab:7048739,orange:16753920,orangered:16729344,orchid:14315734,palegoldenrod:15657130,palegreen:10025880,paleturquoise:11529966,palevioletred:14381203,papayawhip:16773077,peachpuff:16767673,peru:13468991,pink:16761035,plum:14524637,powderblue:11591910,purple:8388736,rebeccapurple:6697881,red:16711680,rosybrown:12357519,royalblue:4286945,saddlebrown:9127187,salmon:16416882,sandybrown:16032864,seagreen:3050327,seashell:16774638,sienna:10506797,silver:12632256,skyblue:8900331,slateblue:6970061,slategray:7372944,slategrey:7372944,snow:16775930,springgreen:65407,steelblue:4620980,tan:13808780,teal:32896,thistle:14204888,tomato:16737095,turquoise:4251856,violet:15631086,wheat:16113331,white:16777215,whitesmoke:16119285,yellow:16776960,yellowgreen:10145074},Qi={h:0,s:0,l:0},ts={h:0,s:0,l:0};function TA(n,e,t){return t<0&&(t+=1),t>1&&(t-=1),t<1/6?n+(e-n)*6*t:t<1/2?e:t<2/3?n+(e-n)*6*(2/3-t):n}var He=class{constructor(e,t,i){return this.isColor=!0,this.r=1,this.g=1,this.b=1,this.set(e,t,i)}set(e,t,i){if(t===void 0&&i===void 0){let a=e;a&&a.isColor?this.copy(a):typeof a=="number"?this.setHex(a):typeof a=="string"&&this.setStyle(a)}else this.setRGB(e,t,i);return this}setScalar(e){return this.r=e,this.g=e,this.b=e,this}setHex(e,t=Pt){return e=Math.floor(e),this.r=(e>>16&255)/255,this.g=(e>>8&255)/255,this.b=(e&255)/255,Xe.colorSpaceToWorking(this,t),this}setRGB(e,t,i,a=Xe.workingColorSpace){return this.r=e,this.g=t,this.b=i,Xe.colorSpaceToWorking(this,a),this}setHSL(e,t,i,a=Xe.workingColorSpace){if(e=Go(e,1),t=je(t,0,1),i=je(i,0,1),t===0)this.r=this.g=this.b=i;else{let s=i<=.5?i*(1+t):i+t-i*t,r=2*i-s;this.r=TA(r,s,e+1/3),this.g=TA(r,s,e),this.b=TA(r,s,e-1/3)}return Xe.colorSpaceToWorking(this,a),this}setStyle(e,t=Pt){function i(s){s!==void 0&&parseFloat(s)<1&&console.warn("THREE.Color: Alpha component of "+e+" will be ignored.")}let a;if(a=/^(\w+)\(([^\)]*)\)/.exec(e)){let s,r=a[1],A=a[2];switch(r){case"rgb":case"rgba":if(s=/^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(A))return i(s[4]),this.setRGB(Math.min(255,parseInt(s[1],10))/255,Math.min(255,parseInt(s[2],10))/255,Math.min(255,parseInt(s[3],10))/255,t);if(s=/^\s*(\d+)\%\s*,\s*(\d+)\%\s*,\s*(\d+)\%\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(A))return i(s[4]),this.setRGB(Math.min(100,parseInt(s[1],10))/100,Math.min(100,parseInt(s[2],10))/100,Math.min(100,parseInt(s[3],10))/100,t);break;case"hsl":case"hsla":if(s=/^\s*(\d*\.?\d+)\s*,\s*(\d*\.?\d+)\%\s*,\s*(\d*\.?\d+)\%\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(A))return i(s[4]),this.setHSL(parseFloat(s[1])/360,parseFloat(s[2])/100,parseFloat(s[3])/100,t);break;default:console.warn("THREE.Color: Unknown color model "+e)}}else if(a=/^\#([A-Fa-f\d]+)$/.exec(e)){let s=a[1],r=s.length;if(r===3)return this.setRGB(parseInt(s.charAt(0),16)/15,parseInt(s.charAt(1),16)/15,parseInt(s.charAt(2),16)/15,t);if(r===6)return this.setHex(parseInt(s,16),t);console.warn("THREE.Color: Invalid hex color "+e)}else if(e&&e.length>0)return this.setColorName(e,t);return this}setColorName(e,t=Pt){let i=Yh[e.toLowerCase()];return i!==void 0?this.setHex(i,t):console.warn("THREE.Color: Unknown color "+e),this}clone(){return new this.constructor(this.r,this.g,this.b)}copy(e){return this.r=e.r,this.g=e.g,this.b=e.b,this}copySRGBToLinear(e){return this.r=Ci(e.r),this.g=Ci(e.g),this.b=Ci(e.b),this}copyLinearToSRGB(e){return this.r=vn(e.r),this.g=vn(e.g),this.b=vn(e.b),this}convertSRGBToLinear(){return this.copySRGBToLinear(this),this}convertLinearToSRGB(){return this.copyLinearToSRGB(this),this}getHex(e=Pt){return Xe.workingToColorSpace(Ct.copy(this),e),Math.round(je(Ct.r*255,0,255))*65536+Math.round(je(Ct.g*255,0,255))*256+Math.round(je(Ct.b*255,0,255))}getHexString(e=Pt){return("000000"+this.getHex(e).toString(16)).slice(-6)}getHSL(e,t=Xe.workingColorSpace){Xe.workingToColorSpace(Ct.copy(this),t);let i=Ct.r,a=Ct.g,s=Ct.b,r=Math.max(i,a,s),A=Math.min(i,a,s),o,c,h=(A+r)/2;if(A===r)o=0,c=0;else{let l=r-A;switch(c=h<=.5?l/(r+A):l/(2-r-A),r){case i:o=(a-s)/l+(a<s?6:0);break;case a:o=(s-i)/l+2;break;case s:o=(i-a)/l+4;break}o/=6}return e.h=o,e.s=c,e.l=h,e}getRGB(e,t=Xe.workingColorSpace){return Xe.workingToColorSpace(Ct.copy(this),t),e.r=Ct.r,e.g=Ct.g,e.b=Ct.b,e}getStyle(e=Pt){Xe.workingToColorSpace(Ct.copy(this),e);let t=Ct.r,i=Ct.g,a=Ct.b;return e!==Pt?`color(${e} ${t.toFixed(3)} ${i.toFixed(3)} ${a.toFixed(3)})`:`rgb(${Math.round(t*255)},${Math.round(i*255)},${Math.round(a*255)})`}offsetHSL(e,t,i){return this.getHSL(Qi),this.setHSL(Qi.h+e,Qi.s+t,Qi.l+i)}add(e){return this.r+=e.r,this.g+=e.g,this.b+=e.b,this}addColors(e,t){return this.r=e.r+t.r,this.g=e.g+t.g,this.b=e.b+t.b,this}addScalar(e){return this.r+=e,this.g+=e,this.b+=e,this}sub(e){return this.r=Math.max(0,this.r-e.r),this.g=Math.max(0,this.g-e.g),this.b=Math.max(0,this.b-e.b),this}multiply(e){return this.r*=e.r,this.g*=e.g,this.b*=e.b,this}multiplyScalar(e){return this.r*=e,this.g*=e,this.b*=e,this}lerp(e,t){return this.r+=(e.r-this.r)*t,this.g+=(e.g-this.g)*t,this.b+=(e.b-this.b)*t,this}lerpColors(e,t,i){return this.r=e.r+(t.r-e.r)*i,this.g=e.g+(t.g-e.g)*i,this.b=e.b+(t.b-e.b)*i,this}lerpHSL(e,t){this.getHSL(Qi),e.getHSL(ts);let i=sa(Qi.h,ts.h,t),a=sa(Qi.s,ts.s,t),s=sa(Qi.l,ts.l,t);return this.setHSL(i,a,s),this}setFromVector3(e){return this.r=e.x,this.g=e.y,this.b=e.z,this}applyMatrix3(e){let t=this.r,i=this.g,a=this.b,s=e.elements;return this.r=s[0]*t+s[3]*i+s[6]*a,this.g=s[1]*t+s[4]*i+s[7]*a,this.b=s[2]*t+s[5]*i+s[8]*a,this}equals(e){return e.r===this.r&&e.g===this.g&&e.b===this.b}fromArray(e,t=0){return this.r=e[t],this.g=e[t+1],this.b=e[t+2],this}toArray(e=[],t=0){return e[t]=this.r,e[t+1]=this.g,e[t+2]=this.b,e}fromBufferAttribute(e,t){return this.r=e.getX(t),this.g=e.getY(t),this.b=e.getZ(t),this}toJSON(){return this.getHex()}*[Symbol.iterator](){yield this.r,yield this.g,yield this.b}},Ct=new He;He.NAMES=Yh;var _d=0,Vt=class extends Ai{constructor(){super(),this.isMaterial=!0,Object.defineProperty(this,"id",{value:_d++}),this.uuid=ri(),this.name="",this.type="Material",this.blending=Wi,this.side=yi,this.vertexColors=!1,this.opacity=1,this.transparent=!1,this.alphaHash=!1,this.blendSrc=xs,this.blendDst=Ms,this.blendEquation=Fi,this.blendSrcAlpha=null,this.blendDstAlpha=null,this.blendEquationAlpha=null,this.blendColor=new He(0,0,0),this.blendAlpha=0,this.depthFunc=Ki,this.depthTest=!0,this.depthWrite=!0,this.stencilWriteMask=255,this.stencilFunc=qA,this.stencilRef=0,this.stencilFuncMask=255,this.stencilFail=qi,this.stencilZFail=qi,this.stencilZPass=qi,this.stencilWrite=!1,this.clippingPlanes=null,this.clipIntersection=!1,this.clipShadows=!1,this.shadowSide=null,this.colorWrite=!0,this.precision=null,this.polygonOffset=!1,this.polygonOffsetFactor=0,this.polygonOffsetUnits=0,this.dithering=!1,this.alphaToCoverage=!1,this.premultipliedAlpha=!1,this.forceSinglePass=!1,this.allowOverride=!0,this.visible=!0,this.toneMapped=!0,this.userData={},this.version=0,this._alphaTest=0}get alphaTest(){return this._alphaTest}set alphaTest(e){this._alphaTest>0!=e>0&&this.version++,this._alphaTest=e}onBeforeRender(){}onBeforeCompile(){}customProgramCacheKey(){return this.onBeforeCompile.toString()}setValues(e){if(e!==void 0)for(let t in e){let i=e[t];if(i===void 0){console.warn(`THREE.Material: parameter '${t}' has value of undefined.`);continue}let a=this[t];if(a===void 0){console.warn(`THREE.Material: '${t}' is not a property of THREE.${this.type}.`);continue}a&&a.isColor?a.set(i):a&&a.isVector3&&i&&i.isVector3?a.copy(i):this[t]=i}}toJSON(e){let t=e===void 0||typeof e=="string";t&&(e={textures:{},images:{}});let i={metadata:{version:4.7,type:"Material",generator:"Material.toJSON"}};i.uuid=this.uuid,i.type=this.type,this.name!==""&&(i.name=this.name),this.color&&this.color.isColor&&(i.color=this.color.getHex()),this.roughness!==void 0&&(i.roughness=this.roughness),this.metalness!==void 0&&(i.metalness=this.metalness),this.sheen!==void 0&&(i.sheen=this.sheen),this.sheenColor&&this.sheenColor.isColor&&(i.sheenColor=this.sheenColor.getHex()),this.sheenRoughness!==void 0&&(i.sheenRoughness=this.sheenRoughness),this.emissive&&this.emissive.isColor&&(i.emissive=this.emissive.getHex()),this.emissiveIntensity!==void 0&&this.emissiveIntensity!==1&&(i.emissiveIntensity=this.emissiveIntensity),this.specular&&this.specular.isColor&&(i.specular=this.specular.getHex()),this.specularIntensity!==void 0&&(i.specularIntensity=this.specularIntensity),this.specularColor&&this.specularColor.isColor&&(i.specularColor=this.specularColor.getHex()),this.shininess!==void 0&&(i.shininess=this.shininess),this.clearcoat!==void 0&&(i.clearcoat=this.clearcoat),this.clearcoatRoughness!==void 0&&(i.clearcoatRoughness=this.clearcoatRoughness),this.clearcoatMap&&this.clearcoatMap.isTexture&&(i.clearcoatMap=this.clearcoatMap.toJSON(e).uuid),this.clearcoatRoughnessMap&&this.clearcoatRoughnessMap.isTexture&&(i.clearcoatRoughnessMap=this.clearcoatRoughnessMap.toJSON(e).uuid),this.clearcoatNormalMap&&this.clearcoatNormalMap.isTexture&&(i.clearcoatNormalMap=this.clearcoatNormalMap.toJSON(e).uuid,i.clearcoatNormalScale=this.clearcoatNormalScale.toArray()),this.sheenColorMap&&this.sheenColorMap.isTexture&&(i.sheenColorMap=this.sheenColorMap.toJSON(e).uuid),this.sheenRoughnessMap&&this.sheenRoughnessMap.isTexture&&(i.sheenRoughnessMap=this.sheenRoughnessMap.toJSON(e).uuid),this.dispersion!==void 0&&(i.dispersion=this.dispersion),this.iridescence!==void 0&&(i.iridescence=this.iridescence),this.iridescenceIOR!==void 0&&(i.iridescenceIOR=this.iridescenceIOR),this.iridescenceThicknessRange!==void 0&&(i.iridescenceThicknessRange=this.iridescenceThicknessRange),this.iridescenceMap&&this.iridescenceMap.isTexture&&(i.iridescenceMap=this.iridescenceMap.toJSON(e).uuid),this.iridescenceThicknessMap&&this.iridescenceThicknessMap.isTexture&&(i.iridescenceThicknessMap=this.iridescenceThicknessMap.toJSON(e).uuid),this.anisotropy!==void 0&&(i.anisotropy=this.anisotropy),this.anisotropyRotation!==void 0&&(i.anisotropyRotation=this.anisotropyRotation),this.anisotropyMap&&this.anisotropyMap.isTexture&&(i.anisotropyMap=this.anisotropyMap.toJSON(e).uuid),this.map&&this.map.isTexture&&(i.map=this.map.toJSON(e).uuid),this.matcap&&this.matcap.isTexture&&(i.matcap=this.matcap.toJSON(e).uuid),this.alphaMap&&this.alphaMap.isTexture&&(i.alphaMap=this.alphaMap.toJSON(e).uuid),this.lightMap&&this.lightMap.isTexture&&(i.lightMap=this.lightMap.toJSON(e).uuid,i.lightMapIntensity=this.lightMapIntensity),this.aoMap&&this.aoMap.isTexture&&(i.aoMap=this.aoMap.toJSON(e).uuid,i.aoMapIntensity=this.aoMapIntensity),this.bumpMap&&this.bumpMap.isTexture&&(i.bumpMap=this.bumpMap.toJSON(e).uuid,i.bumpScale=this.bumpScale),this.normalMap&&this.normalMap.isTexture&&(i.normalMap=this.normalMap.toJSON(e).uuid,i.normalMapType=this.normalMapType,i.normalScale=this.normalScale.toArray()),this.displacementMap&&this.displacementMap.isTexture&&(i.displacementMap=this.displacementMap.toJSON(e).uuid,i.displacementScale=this.displacementScale,i.displacementBias=this.displacementBias),this.roughnessMap&&this.roughnessMap.isTexture&&(i.roughnessMap=this.roughnessMap.toJSON(e).uuid),this.metalnessMap&&this.metalnessMap.isTexture&&(i.metalnessMap=this.metalnessMap.toJSON(e).uuid),this.emissiveMap&&this.emissiveMap.isTexture&&(i.emissiveMap=this.emissiveMap.toJSON(e).uuid),this.specularMap&&this.specularMap.isTexture&&(i.specularMap=this.specularMap.toJSON(e).uuid),this.specularIntensityMap&&this.specularIntensityMap.isTexture&&(i.specularIntensityMap=this.specularIntensityMap.toJSON(e).uuid),this.specularColorMap&&this.specularColorMap.isTexture&&(i.specularColorMap=this.specularColorMap.toJSON(e).uuid),this.envMap&&this.envMap.isTexture&&(i.envMap=this.envMap.toJSON(e).uuid,this.combine!==void 0&&(i.combine=this.combine)),this.envMapRotation!==void 0&&(i.envMapRotation=this.envMapRotation.toArray()),this.envMapIntensity!==void 0&&(i.envMapIntensity=this.envMapIntensity),this.reflectivity!==void 0&&(i.reflectivity=this.reflectivity),this.refractionRatio!==void 0&&(i.refractionRatio=this.refractionRatio),this.gradientMap&&this.gradientMap.isTexture&&(i.gradientMap=this.gradientMap.toJSON(e).uuid),this.transmission!==void 0&&(i.transmission=this.transmission),this.transmissionMap&&this.transmissionMap.isTexture&&(i.transmissionMap=this.transmissionMap.toJSON(e).uuid),this.thickness!==void 0&&(i.thickness=this.thickness),this.thicknessMap&&this.thicknessMap.isTexture&&(i.thicknessMap=this.thicknessMap.toJSON(e).uuid),this.attenuationDistance!==void 0&&this.attenuationDistance!==1/0&&(i.attenuationDistance=this.attenuationDistance),this.attenuationColor!==void 0&&(i.attenuationColor=this.attenuationColor.getHex()),this.size!==void 0&&(i.size=this.size),this.shadowSide!==null&&(i.shadowSide=this.shadowSide),this.sizeAttenuation!==void 0&&(i.sizeAttenuation=this.sizeAttenuation),this.blending!==Wi&&(i.blending=this.blending),this.side!==yi&&(i.side=this.side),this.vertexColors===!0&&(i.vertexColors=!0),this.opacity<1&&(i.opacity=this.opacity),this.transparent===!0&&(i.transparent=!0),this.blendSrc!==xs&&(i.blendSrc=this.blendSrc),this.blendDst!==Ms&&(i.blendDst=this.blendDst),this.blendEquation!==Fi&&(i.blendEquation=this.blendEquation),this.blendSrcAlpha!==null&&(i.blendSrcAlpha=this.blendSrcAlpha),this.blendDstAlpha!==null&&(i.blendDstAlpha=this.blendDstAlpha),this.blendEquationAlpha!==null&&(i.blendEquationAlpha=this.blendEquationAlpha),this.blendColor&&this.blendColor.isColor&&(i.blendColor=this.blendColor.getHex()),this.blendAlpha!==0&&(i.blendAlpha=this.blendAlpha),this.depthFunc!==Ki&&(i.depthFunc=this.depthFunc),this.depthTest===!1&&(i.depthTest=this.depthTest),this.depthWrite===!1&&(i.depthWrite=this.depthWrite),this.colorWrite===!1&&(i.colorWrite=this.colorWrite),this.stencilWriteMask!==255&&(i.stencilWriteMask=this.stencilWriteMask),this.stencilFunc!==qA&&(i.stencilFunc=this.stencilFunc),this.stencilRef!==0&&(i.stencilRef=this.stencilRef),this.stencilFuncMask!==255&&(i.stencilFuncMask=this.stencilFuncMask),this.stencilFail!==qi&&(i.stencilFail=this.stencilFail),this.stencilZFail!==qi&&(i.stencilZFail=this.stencilZFail),this.stencilZPass!==qi&&(i.stencilZPass=this.stencilZPass),this.stencilWrite===!0&&(i.stencilWrite=this.stencilWrite),this.rotation!==void 0&&this.rotation!==0&&(i.rotation=this.rotation),this.polygonOffset===!0&&(i.polygonOffset=!0),this.polygonOffsetFactor!==0&&(i.polygonOffsetFactor=this.polygonOffsetFactor),this.polygonOffsetUnits!==0&&(i.polygonOffsetUnits=this.polygonOffsetUnits),this.linewidth!==void 0&&this.linewidth!==1&&(i.linewidth=this.linewidth),this.dashSize!==void 0&&(i.dashSize=this.dashSize),this.gapSize!==void 0&&(i.gapSize=this.gapSize),this.scale!==void 0&&(i.scale=this.scale),this.dithering===!0&&(i.dithering=!0),this.alphaTest>0&&(i.alphaTest=this.alphaTest),this.alphaHash===!0&&(i.alphaHash=!0),this.alphaToCoverage===!0&&(i.alphaToCoverage=!0),this.premultipliedAlpha===!0&&(i.premultipliedAlpha=!0),this.forceSinglePass===!0&&(i.forceSinglePass=!0),this.wireframe===!0&&(i.wireframe=!0),this.wireframeLinewidth>1&&(i.wireframeLinewidth=this.wireframeLinewidth),this.wireframeLinecap!=="round"&&(i.wireframeLinecap=this.wireframeLinecap),this.wireframeLinejoin!=="round"&&(i.wireframeLinejoin=this.wireframeLinejoin),this.flatShading===!0&&(i.flatShading=!0),this.visible===!1&&(i.visible=!1),this.toneMapped===!1&&(i.toneMapped=!1),this.fog===!1&&(i.fog=!1),Object.keys(this.userData).length>0&&(i.userData=this.userData);function a(s){let r=[];for(let A in s){let o=s[A];delete o.metadata,r.push(o)}return r}if(t){let s=a(e.textures),r=a(e.images);s.length>0&&(i.textures=s),r.length>0&&(i.images=r)}return i}clone(){return new this.constructor().copy(this)}copy(e){this.name=e.name,this.blending=e.blending,this.side=e.side,this.vertexColors=e.vertexColors,this.opacity=e.opacity,this.transparent=e.transparent,this.blendSrc=e.blendSrc,this.blendDst=e.blendDst,this.blendEquation=e.blendEquation,this.blendSrcAlpha=e.blendSrcAlpha,this.blendDstAlpha=e.blendDstAlpha,this.blendEquationAlpha=e.blendEquationAlpha,this.blendColor.copy(e.blendColor),this.blendAlpha=e.blendAlpha,this.depthFunc=e.depthFunc,this.depthTest=e.depthTest,this.depthWrite=e.depthWrite,this.stencilWriteMask=e.stencilWriteMask,this.stencilFunc=e.stencilFunc,this.stencilRef=e.stencilRef,this.stencilFuncMask=e.stencilFuncMask,this.stencilFail=e.stencilFail,this.stencilZFail=e.stencilZFail,this.stencilZPass=e.stencilZPass,this.stencilWrite=e.stencilWrite;let t=e.clippingPlanes,i=null;if(t!==null){let a=t.length;i=new Array(a);for(let s=0;s!==a;++s)i[s]=t[s].clone()}return this.clippingPlanes=i,this.clipIntersection=e.clipIntersection,this.clipShadows=e.clipShadows,this.shadowSide=e.shadowSide,this.colorWrite=e.colorWrite,this.precision=e.precision,this.polygonOffset=e.polygonOffset,this.polygonOffsetFactor=e.polygonOffsetFactor,this.polygonOffsetUnits=e.polygonOffsetUnits,this.dithering=e.dithering,this.alphaTest=e.alphaTest,this.alphaHash=e.alphaHash,this.alphaToCoverage=e.alphaToCoverage,this.premultipliedAlpha=e.premultipliedAlpha,this.forceSinglePass=e.forceSinglePass,this.visible=e.visible,this.toneMapped=e.toneMapped,this.userData=JSON.parse(JSON.stringify(e.userData)),this}dispose(){this.dispatchEvent({type:"dispose"})}set needsUpdate(e){e===!0&&this.version++}},fa=class extends Vt{constructor(e){super(),this.isMeshBasicMaterial=!0,this.type="MeshBasicMaterial",this.color=new He(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new zt,this.combine=gr,this.reflectivity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.specularMap=e.specularMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.combine=e.combine,this.reflectivity=e.reflectivity,this.refractionRatio=e.refractionRatio,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.fog=e.fog,this}};var ft=new T,is=new Ae,Dd=0,vt=class{constructor(e,t,i=!1){if(Array.isArray(e))throw new TypeError("THREE.BufferAttribute: array should be a Typed Array.");this.isBufferAttribute=!0,Object.defineProperty(this,"id",{value:Dd++}),this.name="",this.array=e,this.itemSize=t,this.count=e!==void 0?e.length/t:0,this.normalized=i,this.usage=_s,this.updateRanges=[],this.gpuType=ti,this.version=0}onUploadCallback(){}set needsUpdate(e){e===!0&&this.version++}setUsage(e){return this.usage=e,this}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}copy(e){return this.name=e.name,this.array=new e.array.constructor(e.array),this.itemSize=e.itemSize,this.count=e.count,this.normalized=e.normalized,this.usage=e.usage,this.gpuType=e.gpuType,this}copyAt(e,t,i){e*=this.itemSize,i*=t.itemSize;for(let a=0,s=this.itemSize;a<s;a++)this.array[e+a]=t.array[i+a];return this}copyArray(e){return this.array.set(e),this}applyMatrix3(e){if(this.itemSize===2)for(let t=0,i=this.count;t<i;t++)is.fromBufferAttribute(this,t),is.applyMatrix3(e),this.setXY(t,is.x,is.y);else if(this.itemSize===3)for(let t=0,i=this.count;t<i;t++)ft.fromBufferAttribute(this,t),ft.applyMatrix3(e),this.setXYZ(t,ft.x,ft.y,ft.z);return this}applyMatrix4(e){for(let t=0,i=this.count;t<i;t++)ft.fromBufferAttribute(this,t),ft.applyMatrix4(e),this.setXYZ(t,ft.x,ft.y,ft.z);return this}applyNormalMatrix(e){for(let t=0,i=this.count;t<i;t++)ft.fromBufferAttribute(this,t),ft.applyNormalMatrix(e),this.setXYZ(t,ft.x,ft.y,ft.z);return this}transformDirection(e){for(let t=0,i=this.count;t<i;t++)ft.fromBufferAttribute(this,t),ft.transformDirection(e),this.setXYZ(t,ft.x,ft.y,ft.z);return this}set(e,t=0){return this.array.set(e,t),this}getComponent(e,t){let i=this.array[e*this.itemSize+t];return this.normalized&&(i=Yt(i,this.array)),i}setComponent(e,t,i){return this.normalized&&(i=et(i,this.array)),this.array[e*this.itemSize+t]=i,this}getX(e){let t=this.array[e*this.itemSize];return this.normalized&&(t=Yt(t,this.array)),t}setX(e,t){return this.normalized&&(t=et(t,this.array)),this.array[e*this.itemSize]=t,this}getY(e){let t=this.array[e*this.itemSize+1];return this.normalized&&(t=Yt(t,this.array)),t}setY(e,t){return this.normalized&&(t=et(t,this.array)),this.array[e*this.itemSize+1]=t,this}getZ(e){let t=this.array[e*this.itemSize+2];return this.normalized&&(t=Yt(t,this.array)),t}setZ(e,t){return this.normalized&&(t=et(t,this.array)),this.array[e*this.itemSize+2]=t,this}getW(e){let t=this.array[e*this.itemSize+3];return this.normalized&&(t=Yt(t,this.array)),t}setW(e,t){return this.normalized&&(t=et(t,this.array)),this.array[e*this.itemSize+3]=t,this}setXY(e,t,i){return e*=this.itemSize,this.normalized&&(t=et(t,this.array),i=et(i,this.array)),this.array[e+0]=t,this.array[e+1]=i,this}setXYZ(e,t,i,a){return e*=this.itemSize,this.normalized&&(t=et(t,this.array),i=et(i,this.array),a=et(a,this.array)),this.array[e+0]=t,this.array[e+1]=i,this.array[e+2]=a,this}setXYZW(e,t,i,a,s){return e*=this.itemSize,this.normalized&&(t=et(t,this.array),i=et(i,this.array),a=et(a,this.array),s=et(s,this.array)),this.array[e+0]=t,this.array[e+1]=i,this.array[e+2]=a,this.array[e+3]=s,this}onUpload(e){return this.onUploadCallback=e,this}clone(){return new this.constructor(this.array,this.itemSize).copy(this)}toJSON(){let e={itemSize:this.itemSize,type:this.array.constructor.name,array:Array.from(this.array),normalized:this.normalized};return this.name!==""&&(e.name=this.name),this.usage!==_s&&(e.usage=this.usage),e}};var ua=class extends vt{constructor(e,t,i){super(new Uint16Array(e),t,i)}};var ga=class extends vt{constructor(e,t,i){super(new Uint32Array(e),t,i)}};var Je=class extends vt{constructor(e,t,i){super(new Float32Array(e),t,i)}},Qd=0,Ht=new Ke,RA=new gt,In=new T,Nt=new ci,Yn=new ci,bt=new T,ut=class n extends Ai{constructor(){super(),this.isBufferGeometry=!0,Object.defineProperty(this,"id",{value:Qd++}),this.uuid=ri(),this.name="",this.type="BufferGeometry",this.index=null,this.indirect=null,this.attributes={},this.morphAttributes={},this.morphTargetsRelative=!1,this.groups=[],this.boundingBox=null,this.boundingSphere=null,this.drawRange={start:0,count:1/0},this.userData={}}getIndex(){return this.index}setIndex(e){return Array.isArray(e)?this.index=new(Ho(e)?ga:ua)(e,1):this.index=e,this}setIndirect(e){return this.indirect=e,this}getIndirect(){return this.indirect}getAttribute(e){return this.attributes[e]}setAttribute(e,t){return this.attributes[e]=t,this}deleteAttribute(e){return delete this.attributes[e],this}hasAttribute(e){return this.attributes[e]!==void 0}addGroup(e,t,i=0){this.groups.push({start:e,count:t,materialIndex:i})}clearGroups(){this.groups=[]}setDrawRange(e,t){this.drawRange.start=e,this.drawRange.count=t}applyMatrix4(e){let t=this.attributes.position;t!==void 0&&(t.applyMatrix4(e),t.needsUpdate=!0);let i=this.attributes.normal;if(i!==void 0){let s=new ze().getNormalMatrix(e);i.applyNormalMatrix(s),i.needsUpdate=!0}let a=this.attributes.tangent;return a!==void 0&&(a.transformDirection(e),a.needsUpdate=!0),this.boundingBox!==null&&this.computeBoundingBox(),this.boundingSphere!==null&&this.computeBoundingSphere(),this}applyQuaternion(e){return Ht.makeRotationFromQuaternion(e),this.applyMatrix4(Ht),this}rotateX(e){return Ht.makeRotationX(e),this.applyMatrix4(Ht),this}rotateY(e){return Ht.makeRotationY(e),this.applyMatrix4(Ht),this}rotateZ(e){return Ht.makeRotationZ(e),this.applyMatrix4(Ht),this}translate(e,t,i){return Ht.makeTranslation(e,t,i),this.applyMatrix4(Ht),this}scale(e,t,i){return Ht.makeScale(e,t,i),this.applyMatrix4(Ht),this}lookAt(e){return RA.lookAt(e),RA.updateMatrix(),this.applyMatrix4(RA.matrix),this}center(){return this.computeBoundingBox(),this.boundingBox.getCenter(In).negate(),this.translate(In.x,In.y,In.z),this}setFromPoints(e){let t=this.getAttribute("position");if(t===void 0){let i=[];for(let a=0,s=e.length;a<s;a++){let r=e[a];i.push(r.x,r.y,r.z||0)}this.setAttribute("position",new Je(i,3))}else{let i=Math.min(e.length,t.count);for(let a=0;a<i;a++){let s=e[a];t.setXYZ(a,s.x,s.y,s.z||0)}e.length>t.count&&console.warn("THREE.BufferGeometry: Buffer size too small for points data. Use .dispose() and create a new geometry."),t.needsUpdate=!0}return this}computeBoundingBox(){this.boundingBox===null&&(this.boundingBox=new ci);let e=this.attributes.position,t=this.morphAttributes.position;if(e&&e.isGLBufferAttribute){console.error("THREE.BufferGeometry.computeBoundingBox(): GLBufferAttribute requires a manual bounding box.",this),this.boundingBox.set(new T(-1/0,-1/0,-1/0),new T(1/0,1/0,1/0));return}if(e!==void 0){if(this.boundingBox.setFromBufferAttribute(e),t)for(let i=0,a=t.length;i<a;i++){let s=t[i];Nt.setFromBufferAttribute(s),this.morphTargetsRelative?(bt.addVectors(this.boundingBox.min,Nt.min),this.boundingBox.expandByPoint(bt),bt.addVectors(this.boundingBox.max,Nt.max),this.boundingBox.expandByPoint(bt)):(this.boundingBox.expandByPoint(Nt.min),this.boundingBox.expandByPoint(Nt.max))}}else this.boundingBox.makeEmpty();(isNaN(this.boundingBox.min.x)||isNaN(this.boundingBox.min.y)||isNaN(this.boundingBox.min.z))&&console.error('THREE.BufferGeometry.computeBoundingBox(): Computed min/max have NaN values. The "position" attribute is likely to have NaN values.',this)}computeBoundingSphere(){this.boundingSphere===null&&(this.boundingSphere=new hi);let e=this.attributes.position,t=this.morphAttributes.position;if(e&&e.isGLBufferAttribute){console.error("THREE.BufferGeometry.computeBoundingSphere(): GLBufferAttribute requires a manual bounding sphere.",this),this.boundingSphere.set(new T,1/0);return}if(e){let i=this.boundingSphere.center;if(Nt.setFromBufferAttribute(e),t)for(let s=0,r=t.length;s<r;s++){let A=t[s];Yn.setFromBufferAttribute(A),this.morphTargetsRelative?(bt.addVectors(Nt.min,Yn.min),Nt.expandByPoint(bt),bt.addVectors(Nt.max,Yn.max),Nt.expandByPoint(bt)):(Nt.expandByPoint(Yn.min),Nt.expandByPoint(Yn.max))}Nt.getCenter(i);let a=0;for(let s=0,r=e.count;s<r;s++)bt.fromBufferAttribute(e,s),a=Math.max(a,i.distanceToSquared(bt));if(t)for(let s=0,r=t.length;s<r;s++){let A=t[s],o=this.morphTargetsRelative;for(let c=0,h=A.count;c<h;c++)bt.fromBufferAttribute(A,c),o&&(In.fromBufferAttribute(e,c),bt.add(In)),a=Math.max(a,i.distanceToSquared(bt))}this.boundingSphere.radius=Math.sqrt(a),isNaN(this.boundingSphere.radius)&&console.error('THREE.BufferGeometry.computeBoundingSphere(): Computed radius is NaN. The "position" attribute is likely to have NaN values.',this)}}computeTangents(){let e=this.index,t=this.attributes;if(e===null||t.position===void 0||t.normal===void 0||t.uv===void 0){console.error("THREE.BufferGeometry: .computeTangents() failed. Missing required attributes (index, position, normal or uv)");return}let i=t.position,a=t.normal,s=t.uv;this.hasAttribute("tangent")===!1&&this.setAttribute("tangent",new vt(new Float32Array(4*i.count),4));let r=this.getAttribute("tangent"),A=[],o=[];for(let _=0;_<i.count;_++)A[_]=new T,o[_]=new T;let c=new T,h=new T,l=new T,m=new Ae,f=new Ae,u=new Ae,p=new T,g=new T;function d(_,M,B){c.fromBufferAttribute(i,_),h.fromBufferAttribute(i,M),l.fromBufferAttribute(i,B),m.fromBufferAttribute(s,_),f.fromBufferAttribute(s,M),u.fromBufferAttribute(s,B),h.sub(c),l.sub(c),f.sub(m),u.sub(m);let D=1/(f.x*u.y-u.x*f.y);isFinite(D)&&(p.copy(h).multiplyScalar(u.y).addScaledVector(l,-f.y).multiplyScalar(D),g.copy(l).multiplyScalar(f.x).addScaledVector(h,-u.x).multiplyScalar(D),A[_].add(p),A[M].add(p),A[B].add(p),o[_].add(g),o[M].add(g),o[B].add(g))}let b=this.groups;b.length===0&&(b=[{start:0,count:e.count}]);for(let _=0,M=b.length;_<M;++_){let B=b[_],D=B.start,R=B.count;for(let P=D,G=D+R;P<G;P+=3)d(e.getX(P+0),e.getX(P+1),e.getX(P+2))}let E=new T,I=new T,C=new T,x=new T;function v(_){C.fromBufferAttribute(a,_),x.copy(C);let M=A[_];E.copy(M),E.sub(C.multiplyScalar(C.dot(M))).normalize(),I.crossVectors(x,M);let D=I.dot(o[_])<0?-1:1;r.setXYZW(_,E.x,E.y,E.z,D)}for(let _=0,M=b.length;_<M;++_){let B=b[_],D=B.start,R=B.count;for(let P=D,G=D+R;P<G;P+=3)v(e.getX(P+0)),v(e.getX(P+1)),v(e.getX(P+2))}}computeVertexNormals(){let e=this.index,t=this.getAttribute("position");if(t!==void 0){let i=this.getAttribute("normal");if(i===void 0)i=new vt(new Float32Array(t.count*3),3),this.setAttribute("normal",i);else for(let m=0,f=i.count;m<f;m++)i.setXYZ(m,0,0,0);let a=new T,s=new T,r=new T,A=new T,o=new T,c=new T,h=new T,l=new T;if(e)for(let m=0,f=e.count;m<f;m+=3){let u=e.getX(m+0),p=e.getX(m+1),g=e.getX(m+2);a.fromBufferAttribute(t,u),s.fromBufferAttribute(t,p),r.fromBufferAttribute(t,g),h.subVectors(r,s),l.subVectors(a,s),h.cross(l),A.fromBufferAttribute(i,u),o.fromBufferAttribute(i,p),c.fromBufferAttribute(i,g),A.add(h),o.add(h),c.add(h),i.setXYZ(u,A.x,A.y,A.z),i.setXYZ(p,o.x,o.y,o.z),i.setXYZ(g,c.x,c.y,c.z)}else for(let m=0,f=t.count;m<f;m+=3)a.fromBufferAttribute(t,m+0),s.fromBufferAttribute(t,m+1),r.fromBufferAttribute(t,m+2),h.subVectors(r,s),l.subVectors(a,s),h.cross(l),i.setXYZ(m+0,h.x,h.y,h.z),i.setXYZ(m+1,h.x,h.y,h.z),i.setXYZ(m+2,h.x,h.y,h.z);this.normalizeNormals(),i.needsUpdate=!0}}normalizeNormals(){let e=this.attributes.normal;for(let t=0,i=e.count;t<i;t++)bt.fromBufferAttribute(e,t),bt.normalize(),e.setXYZ(t,bt.x,bt.y,bt.z)}toNonIndexed(){function e(A,o){let c=A.array,h=A.itemSize,l=A.normalized,m=new c.constructor(o.length*h),f=0,u=0;for(let p=0,g=o.length;p<g;p++){A.isInterleavedBufferAttribute?f=o[p]*A.data.stride+A.offset:f=o[p]*h;for(let d=0;d<h;d++)m[u++]=c[f++]}return new vt(m,h,l)}if(this.index===null)return console.warn("THREE.BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed."),this;let t=new n,i=this.index.array,a=this.attributes;for(let A in a){let o=a[A],c=e(o,i);t.setAttribute(A,c)}let s=this.morphAttributes;for(let A in s){let o=[],c=s[A];for(let h=0,l=c.length;h<l;h++){let m=c[h],f=e(m,i);o.push(f)}t.morphAttributes[A]=o}t.morphTargetsRelative=this.morphTargetsRelative;let r=this.groups;for(let A=0,o=r.length;A<o;A++){let c=r[A];t.addGroup(c.start,c.count,c.materialIndex)}return t}toJSON(){let e={metadata:{version:4.7,type:"BufferGeometry",generator:"BufferGeometry.toJSON"}};if(e.uuid=this.uuid,e.type=this.type,this.name!==""&&(e.name=this.name),Object.keys(this.userData).length>0&&(e.userData=this.userData),this.parameters!==void 0){let o=this.parameters;for(let c in o)o[c]!==void 0&&(e[c]=o[c]);return e}e.data={attributes:{}};let t=this.index;t!==null&&(e.data.index={type:t.array.constructor.name,array:Array.prototype.slice.call(t.array)});let i=this.attributes;for(let o in i){let c=i[o];e.data.attributes[o]=c.toJSON(e.data)}let a={},s=!1;for(let o in this.morphAttributes){let c=this.morphAttributes[o],h=[];for(let l=0,m=c.length;l<m;l++){let f=c[l];h.push(f.toJSON(e.data))}h.length>0&&(a[o]=h,s=!0)}s&&(e.data.morphAttributes=a,e.data.morphTargetsRelative=this.morphTargetsRelative);let r=this.groups;r.length>0&&(e.data.groups=JSON.parse(JSON.stringify(r)));let A=this.boundingSphere;return A!==null&&(e.data.boundingSphere=A.toJSON()),e}clone(){return new this.constructor().copy(this)}copy(e){this.index=null,this.attributes={},this.morphAttributes={},this.groups=[],this.boundingBox=null,this.boundingSphere=null;let t={};this.name=e.name;let i=e.index;i!==null&&this.setIndex(i.clone());let a=e.attributes;for(let c in a){let h=a[c];this.setAttribute(c,h.clone(t))}let s=e.morphAttributes;for(let c in s){let h=[],l=s[c];for(let m=0,f=l.length;m<f;m++)h.push(l[m].clone(t));this.morphAttributes[c]=h}this.morphTargetsRelative=e.morphTargetsRelative;let r=e.groups;for(let c=0,h=r.length;c<h;c++){let l=r[c];this.addGroup(l.start,l.count,l.materialIndex)}let A=e.boundingBox;A!==null&&(this.boundingBox=A.clone());let o=e.boundingSphere;return o!==null&&(this.boundingSphere=o.clone()),this.drawRange.start=e.drawRange.start,this.drawRange.count=e.drawRange.count,this.userData=e.userData,this}dispose(){this.dispatchEvent({type:"dispose"})}},kc=new Ke,zi=new Yi,ns=new hi,Lc=new T,as=new T,ss=new T,rs=new T,FA=new T,As=new T,Oc=new T,os=new T,Qt=class extends gt{constructor(e=new ut,t=new fa){super(),this.isMesh=!0,this.type="Mesh",this.geometry=e,this.material=t,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.count=1,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),e.morphTargetInfluences!==void 0&&(this.morphTargetInfluences=e.morphTargetInfluences.slice()),e.morphTargetDictionary!==void 0&&(this.morphTargetDictionary=Object.assign({},e.morphTargetDictionary)),this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}updateMorphTargets(){let t=this.geometry.morphAttributes,i=Object.keys(t);if(i.length>0){let a=t[i[0]];if(a!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let s=0,r=a.length;s<r;s++){let A=a[s].name||String(s);this.morphTargetInfluences.push(0),this.morphTargetDictionary[A]=s}}}}getVertexPosition(e,t){let i=this.geometry,a=i.attributes.position,s=i.morphAttributes.position,r=i.morphTargetsRelative;t.fromBufferAttribute(a,e);let A=this.morphTargetInfluences;if(s&&A){As.set(0,0,0);for(let o=0,c=s.length;o<c;o++){let h=A[o],l=s[o];h!==0&&(FA.fromBufferAttribute(l,e),r?As.addScaledVector(FA,h):As.addScaledVector(FA.sub(t),h))}t.add(As)}return t}raycast(e,t){let i=this.geometry,a=this.material,s=this.matrixWorld;a!==void 0&&(i.boundingSphere===null&&i.computeBoundingSphere(),ns.copy(i.boundingSphere),ns.applyMatrix4(s),zi.copy(e.ray).recast(e.near),!(ns.containsPoint(zi.origin)===!1&&(zi.intersectSphere(ns,Lc)===null||zi.origin.distanceToSquared(Lc)>(e.far-e.near)**2))&&(kc.copy(s).invert(),zi.copy(e.ray).applyMatrix4(kc),!(i.boundingBox!==null&&zi.intersectsBox(i.boundingBox)===!1)&&this._computeIntersections(e,t,zi)))}_computeIntersections(e,t,i){let a,s=this.geometry,r=this.material,A=s.index,o=s.attributes.position,c=s.attributes.uv,h=s.attributes.uv1,l=s.attributes.normal,m=s.groups,f=s.drawRange;if(A!==null)if(Array.isArray(r))for(let u=0,p=m.length;u<p;u++){let g=m[u],d=r[g.materialIndex],b=Math.max(g.start,f.start),E=Math.min(A.count,Math.min(g.start+g.count,f.start+f.count));for(let I=b,C=E;I<C;I+=3){let x=A.getX(I),v=A.getX(I+1),_=A.getX(I+2);a=cs(this,d,e,i,c,h,l,x,v,_),a&&(a.faceIndex=Math.floor(I/3),a.face.materialIndex=g.materialIndex,t.push(a))}}else{let u=Math.max(0,f.start),p=Math.min(A.count,f.start+f.count);for(let g=u,d=p;g<d;g+=3){let b=A.getX(g),E=A.getX(g+1),I=A.getX(g+2);a=cs(this,r,e,i,c,h,l,b,E,I),a&&(a.faceIndex=Math.floor(g/3),t.push(a))}}else if(o!==void 0)if(Array.isArray(r))for(let u=0,p=m.length;u<p;u++){let g=m[u],d=r[g.materialIndex],b=Math.max(g.start,f.start),E=Math.min(o.count,Math.min(g.start+g.count,f.start+f.count));for(let I=b,C=E;I<C;I+=3){let x=I,v=I+1,_=I+2;a=cs(this,d,e,i,c,h,l,x,v,_),a&&(a.faceIndex=Math.floor(I/3),a.face.materialIndex=g.materialIndex,t.push(a))}}else{let u=Math.max(0,f.start),p=Math.min(o.count,f.start+f.count);for(let g=u,d=p;g<d;g+=3){let b=g,E=g+1,I=g+2;a=cs(this,r,e,i,c,h,l,b,E,I),a&&(a.faceIndex=Math.floor(g/3),t.push(a))}}}};function Td(n,e,t,i,a,s,r,A){let o;if(e.side===wt?o=i.intersectTriangle(r,s,a,!0,A):o=i.intersectTriangle(a,s,r,e.side===yi,A),o===null)return null;os.copy(A),os.applyMatrix4(n.matrixWorld);let c=t.ray.origin.distanceTo(os);return c<t.near||c>t.far?null:{distance:c,point:os.clone(),object:n}}function cs(n,e,t,i,a,s,r,A,o,c){n.getVertexPosition(A,as),n.getVertexPosition(o,ss),n.getVertexPosition(c,rs);let h=Td(n,e,t,i,as,ss,rs,Oc);if(h){let l=new T;Ei.getBarycoord(Oc,as,ss,rs,l),a&&(h.uv=Ei.getInterpolatedAttribute(a,A,o,c,l,new Ae)),s&&(h.uv1=Ei.getInterpolatedAttribute(s,A,o,c,l,new Ae)),r&&(h.normal=Ei.getInterpolatedAttribute(r,A,o,c,l,new T),h.normal.dot(i.direction)>0&&h.normal.multiplyScalar(-1));let m={a:A,b:o,c,normal:new T,materialIndex:0};Ei.getNormal(as,ss,rs,m.normal),h.face=m,h.barycoord=l}return h}var Rn=class n extends ut{constructor(e=1,t=1,i=1,a=1,s=1,r=1){super(),this.type="BoxGeometry",this.parameters={width:e,height:t,depth:i,widthSegments:a,heightSegments:s,depthSegments:r};let A=this;a=Math.floor(a),s=Math.floor(s),r=Math.floor(r);let o=[],c=[],h=[],l=[],m=0,f=0;u("z","y","x",-1,-1,i,t,e,r,s,0),u("z","y","x",1,-1,i,t,-e,r,s,1),u("x","z","y",1,1,e,i,t,a,r,2),u("x","z","y",1,-1,e,i,-t,a,r,3),u("x","y","z",1,-1,e,t,i,a,s,4),u("x","y","z",-1,-1,e,t,-i,a,s,5),this.setIndex(o),this.setAttribute("position",new Je(c,3)),this.setAttribute("normal",new Je(h,3)),this.setAttribute("uv",new Je(l,2));function u(p,g,d,b,E,I,C,x,v,_,M){let B=I/v,D=C/_,R=I/2,P=C/2,G=x/2,O=v+1,k=_+1,K=0,H=0,ee=new T;for(let oe=0;oe<k;oe++){let le=oe*D-P;for(let Ee=0;Ee<O;Ee++){let Ue=Ee*B-R;ee[p]=Ue*b,ee[g]=le*E,ee[d]=G,c.push(ee.x,ee.y,ee.z),ee[p]=0,ee[g]=0,ee[d]=x>0?1:-1,h.push(ee.x,ee.y,ee.z),l.push(Ee/v),l.push(1-oe/_),K+=1}}for(let oe=0;oe<_;oe++)for(let le=0;le<v;le++){let Ee=m+le+O*oe,Ue=m+le+O*(oe+1),Qe=m+(le+1)+O*(oe+1),Ce=m+(le+1)+O*oe;o.push(Ee,Ue,Ce),o.push(Ue,Qe,Ce),H+=6}A.addGroup(f,H,M),f+=H,m+=K}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new n(e.width,e.height,e.depth,e.widthSegments,e.heightSegments,e.depthSegments)}};function tn(n){let e={};for(let t in n){e[t]={};for(let i in n[t]){let a=n[t][i];a&&(a.isColor||a.isMatrix3||a.isMatrix4||a.isVector2||a.isVector3||a.isVector4||a.isTexture||a.isQuaternion)?a.isRenderTargetTexture?(console.warn("UniformsUtils: Textures of render targets cannot be cloned via cloneUniforms() or mergeUniforms()."),e[t][i]=null):e[t][i]=a.clone():Array.isArray(a)?e[t][i]=a.slice():e[t][i]=a}}return e}function xt(n){let e={};for(let t=0;t<n.length;t++){let i=tn(n[t]);for(let a in i)e[a]=i[a]}return e}function Rd(n){let e=[];for(let t=0;t<n.length;t++)e.push(n[t].clone());return e}function zo(n){let e=n.getRenderTarget();return e===null?n.outputColorSpace:e.isXRRenderTarget===!0?e.texture.colorSpace:Xe.workingColorSpace}var Xh={clone:tn,merge:xt},Fd=`void main() {
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`,Ud=`void main() {
	gl_FragColor = vec4( 1.0, 0.0, 0.0, 1.0 );
}`,$t=class extends Vt{constructor(e){super(),this.isShaderMaterial=!0,this.type="ShaderMaterial",this.defines={},this.uniforms={},this.uniformsGroups=[],this.vertexShader=Fd,this.fragmentShader=Ud,this.linewidth=1,this.wireframe=!1,this.wireframeLinewidth=1,this.fog=!1,this.lights=!1,this.clipping=!1,this.forceSinglePass=!0,this.extensions={clipCullDistance:!1,multiDraw:!1},this.defaultAttributeValues={color:[1,1,1],uv:[0,0],uv1:[0,0]},this.index0AttributeName=void 0,this.uniformsNeedUpdate=!1,this.glslVersion=null,e!==void 0&&this.setValues(e)}copy(e){return super.copy(e),this.fragmentShader=e.fragmentShader,this.vertexShader=e.vertexShader,this.uniforms=tn(e.uniforms),this.uniformsGroups=Rd(e.uniformsGroups),this.defines=Object.assign({},e.defines),this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.fog=e.fog,this.lights=e.lights,this.clipping=e.clipping,this.extensions=Object.assign({},e.extensions),this.glslVersion=e.glslVersion,this}toJSON(e){let t=super.toJSON(e);t.glslVersion=this.glslVersion,t.uniforms={};for(let a in this.uniforms){let r=this.uniforms[a].value;r&&r.isTexture?t.uniforms[a]={type:"t",value:r.toJSON(e).uuid}:r&&r.isColor?t.uniforms[a]={type:"c",value:r.getHex()}:r&&r.isVector2?t.uniforms[a]={type:"v2",value:r.toArray()}:r&&r.isVector3?t.uniforms[a]={type:"v3",value:r.toArray()}:r&&r.isVector4?t.uniforms[a]={type:"v4",value:r.toArray()}:r&&r.isMatrix3?t.uniforms[a]={type:"m3",value:r.toArray()}:r&&r.isMatrix4?t.uniforms[a]={type:"m4",value:r.toArray()}:t.uniforms[a]={value:r}}Object.keys(this.defines).length>0&&(t.defines=this.defines),t.vertexShader=this.vertexShader,t.fragmentShader=this.fragmentShader,t.lights=this.lights,t.clipping=this.clipping;let i={};for(let a in this.extensions)this.extensions[a]===!0&&(i[a]=!0);return Object.keys(i).length>0&&(t.extensions=i),t}},pa=class extends gt{constructor(){super(),this.isCamera=!0,this.type="Camera",this.matrixWorldInverse=new Ke,this.projectionMatrix=new Ke,this.projectionMatrixInverse=new Ke,this.coordinateSystem=Xt,this._reversedDepth=!1}get reversedDepth(){return this._reversedDepth}copy(e,t){return super.copy(e,t),this.matrixWorldInverse.copy(e.matrixWorldInverse),this.projectionMatrix.copy(e.projectionMatrix),this.projectionMatrixInverse.copy(e.projectionMatrixInverse),this.coordinateSystem=e.coordinateSystem,this}getWorldDirection(e){return super.getWorldDirection(e).negate()}updateMatrixWorld(e){super.updateMatrixWorld(e),this.matrixWorldInverse.copy(this.matrixWorld).invert()}updateWorldMatrix(e,t){super.updateWorldMatrix(e,t),this.matrixWorldInverse.copy(this.matrixWorld).invert()}clone(){return new this.constructor().copy(this)}},Ti=new T,Gc=new Ae,Hc=new Ae,yt=class extends pa{constructor(e=50,t=1,i=.1,a=2e3){super(),this.isPerspectiveCamera=!0,this.type="PerspectiveCamera",this.fov=e,this.zoom=1,this.near=i,this.far=a,this.focus=10,this.aspect=t,this.view=null,this.filmGauge=35,this.filmOffset=0,this.updateProjectionMatrix()}copy(e,t){return super.copy(e,t),this.fov=e.fov,this.zoom=e.zoom,this.near=e.near,this.far=e.far,this.focus=e.focus,this.aspect=e.aspect,this.view=e.view===null?null:Object.assign({},e.view),this.filmGauge=e.filmGauge,this.filmOffset=e.filmOffset,this}setFocalLength(e){let t=.5*this.getFilmHeight()/e;this.fov=_n*2*Math.atan(t),this.updateProjectionMatrix()}getFocalLength(){let e=Math.tan(aa*.5*this.fov);return .5*this.getFilmHeight()/e}getEffectiveFOV(){return _n*2*Math.atan(Math.tan(aa*.5*this.fov)/this.zoom)}getFilmWidth(){return this.filmGauge*Math.min(this.aspect,1)}getFilmHeight(){return this.filmGauge/Math.max(this.aspect,1)}getViewBounds(e,t,i){Ti.set(-1,-1,.5).applyMatrix4(this.projectionMatrixInverse),t.set(Ti.x,Ti.y).multiplyScalar(-e/Ti.z),Ti.set(1,1,.5).applyMatrix4(this.projectionMatrixInverse),i.set(Ti.x,Ti.y).multiplyScalar(-e/Ti.z)}getViewSize(e,t){return this.getViewBounds(e,Gc,Hc),t.subVectors(Hc,Gc)}setViewOffset(e,t,i,a,s,r){this.aspect=e/t,this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=e,this.view.fullHeight=t,this.view.offsetX=i,this.view.offsetY=a,this.view.width=s,this.view.height=r,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let e=this.near,t=e*Math.tan(aa*.5*this.fov)/this.zoom,i=2*t,a=this.aspect*i,s=-.5*a,r=this.view;if(this.view!==null&&this.view.enabled){let o=r.fullWidth,c=r.fullHeight;s+=r.offsetX*a/o,t-=r.offsetY*i/c,a*=r.width/o,i*=r.height/c}let A=this.filmOffset;A!==0&&(s+=e*A/this.getFilmWidth()),this.projectionMatrix.makePerspective(s,s+a,t,t-i,e,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(e){let t=super.toJSON(e);return t.object.fov=this.fov,t.object.zoom=this.zoom,t.object.near=this.near,t.object.far=this.far,t.object.focus=this.focus,t.object.aspect=this.aspect,this.view!==null&&(t.object.view=Object.assign({},this.view)),t.object.filmGauge=this.filmGauge,t.object.filmOffset=this.filmOffset,t}},En=-90,Cn=1,Rs=class extends gt{constructor(e,t,i){super(),this.type="CubeCamera",this.renderTarget=i,this.coordinateSystem=null,this.activeMipmapLevel=0;let a=new yt(En,Cn,e,t);a.layers=this.layers,this.add(a);let s=new yt(En,Cn,e,t);s.layers=this.layers,this.add(s);let r=new yt(En,Cn,e,t);r.layers=this.layers,this.add(r);let A=new yt(En,Cn,e,t);A.layers=this.layers,this.add(A);let o=new yt(En,Cn,e,t);o.layers=this.layers,this.add(o);let c=new yt(En,Cn,e,t);c.layers=this.layers,this.add(c)}updateCoordinateSystem(){let e=this.coordinateSystem,t=this.children.concat(),[i,a,s,r,A,o]=t;for(let c of t)this.remove(c);if(e===Xt)i.up.set(0,1,0),i.lookAt(1,0,0),a.up.set(0,1,0),a.lookAt(-1,0,0),s.up.set(0,0,-1),s.lookAt(0,1,0),r.up.set(0,0,1),r.lookAt(0,-1,0),A.up.set(0,1,0),A.lookAt(0,0,1),o.up.set(0,1,0),o.lookAt(0,0,-1);else if(e===ha)i.up.set(0,-1,0),i.lookAt(-1,0,0),a.up.set(0,-1,0),a.lookAt(1,0,0),s.up.set(0,0,1),s.lookAt(0,1,0),r.up.set(0,0,-1),r.lookAt(0,-1,0),A.up.set(0,-1,0),A.lookAt(0,0,1),o.up.set(0,-1,0),o.lookAt(0,0,-1);else throw new Error("THREE.CubeCamera.updateCoordinateSystem(): Invalid coordinate system: "+e);for(let c of t)this.add(c),c.updateMatrixWorld()}update(e,t){this.parent===null&&this.updateMatrixWorld();let{renderTarget:i,activeMipmapLevel:a}=this;this.coordinateSystem!==e.coordinateSystem&&(this.coordinateSystem=e.coordinateSystem,this.updateCoordinateSystem());let[s,r,A,o,c,h]=this.children,l=e.getRenderTarget(),m=e.getActiveCubeFace(),f=e.getActiveMipmapLevel(),u=e.xr.enabled;e.xr.enabled=!1;let p=i.texture.generateMipmaps;i.texture.generateMipmaps=!1,e.setRenderTarget(i,0,a),e.render(t,s),e.setRenderTarget(i,1,a),e.render(t,r),e.setRenderTarget(i,2,a),e.render(t,A),e.setRenderTarget(i,3,a),e.render(t,o),e.setRenderTarget(i,4,a),e.render(t,c),i.texture.generateMipmaps=p,e.setRenderTarget(i,5,a),e.render(t,h),e.setRenderTarget(l,m,f),e.xr.enabled=u,i.texture.needsPMREMUpdate=!0}},ma=class extends Bt{constructor(e=[],t=$i,i,a,s,r,A,o,c,h){super(e,t,i,a,s,r,A,o,c,h),this.isCubeTexture=!0,this.flipY=!1}get images(){return this.image}set images(e){this.image=e}},Fs=class extends oi{constructor(e=1,t={}){super(e,e,t),this.isWebGLCubeRenderTarget=!0;let i={width:e,height:e,depth:1},a=[i,i,i,i,i,i];this.texture=new ma(a),this._setTextureOptions(t),this.texture.isRenderTargetTexture=!0}fromEquirectangularTexture(e,t){this.texture.type=t.type,this.texture.colorSpace=t.colorSpace,this.texture.generateMipmaps=t.generateMipmaps,this.texture.minFilter=t.minFilter,this.texture.magFilter=t.magFilter;let i={uniforms:{tEquirect:{value:null}},vertexShader:`

				varying vec3 vWorldDirection;

				vec3 transformDirection( in vec3 dir, in mat4 matrix ) {

					return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );

				}

				void main() {

					vWorldDirection = transformDirection( position, modelMatrix );

					#include <begin_vertex>
					#include <project_vertex>

				}
			`,fragmentShader:`

				uniform sampler2D tEquirect;

				varying vec3 vWorldDirection;

				#include <common>

				void main() {

					vec3 direction = normalize( vWorldDirection );

					vec2 sampleUV = equirectUv( direction );

					gl_FragColor = texture2D( tEquirect, sampleUV );

				}
			`},a=new Rn(5,5,5),s=new $t({name:"CubemapFromEquirect",uniforms:tn(i.uniforms),vertexShader:i.vertexShader,fragmentShader:i.fragmentShader,side:wt,blending:xi});s.uniforms.tEquirect.value=t;let r=new Qt(a,s),A=t.minFilter;return t.minFilter===Pi&&(t.minFilter=Zt),new Rs(1,10,this).update(e,r),t.minFilter=A,r.geometry.dispose(),r.material.dispose(),this}clear(e,t=!0,i=!0,a=!0){let s=e.getRenderTarget();for(let r=0;r<6;r++)e.setRenderTarget(this,r),e.clear(t,i,a);e.setRenderTarget(s)}},ji=class extends gt{constructor(){super(),this.isGroup=!0,this.type="Group"}},Nd={type:"move"},Fn=class{constructor(){this._targetRay=null,this._grip=null,this._hand=null}getHandSpace(){return this._hand===null&&(this._hand=new ji,this._hand.matrixAutoUpdate=!1,this._hand.visible=!1,this._hand.joints={},this._hand.inputState={pinching:!1}),this._hand}getTargetRaySpace(){return this._targetRay===null&&(this._targetRay=new ji,this._targetRay.matrixAutoUpdate=!1,this._targetRay.visible=!1,this._targetRay.hasLinearVelocity=!1,this._targetRay.linearVelocity=new T,this._targetRay.hasAngularVelocity=!1,this._targetRay.angularVelocity=new T),this._targetRay}getGripSpace(){return this._grip===null&&(this._grip=new ji,this._grip.matrixAutoUpdate=!1,this._grip.visible=!1,this._grip.hasLinearVelocity=!1,this._grip.linearVelocity=new T,this._grip.hasAngularVelocity=!1,this._grip.angularVelocity=new T),this._grip}dispatchEvent(e){return this._targetRay!==null&&this._targetRay.dispatchEvent(e),this._grip!==null&&this._grip.dispatchEvent(e),this._hand!==null&&this._hand.dispatchEvent(e),this}connect(e){if(e&&e.hand){let t=this._hand;if(t)for(let i of e.hand.values())this._getHandJoint(t,i)}return this.dispatchEvent({type:"connected",data:e}),this}disconnect(e){return this.dispatchEvent({type:"disconnected",data:e}),this._targetRay!==null&&(this._targetRay.visible=!1),this._grip!==null&&(this._grip.visible=!1),this._hand!==null&&(this._hand.visible=!1),this}update(e,t,i){let a=null,s=null,r=null,A=this._targetRay,o=this._grip,c=this._hand;if(e&&t.session.visibilityState!=="visible-blurred"){if(c&&e.hand){r=!0;for(let p of e.hand.values()){let g=t.getJointPose(p,i),d=this._getHandJoint(c,p);g!==null&&(d.matrix.fromArray(g.transform.matrix),d.matrix.decompose(d.position,d.rotation,d.scale),d.matrixWorldNeedsUpdate=!0,d.jointRadius=g.radius),d.visible=g!==null}let h=c.joints["index-finger-tip"],l=c.joints["thumb-tip"],m=h.position.distanceTo(l.position),f=.02,u=.005;c.inputState.pinching&&m>f+u?(c.inputState.pinching=!1,this.dispatchEvent({type:"pinchend",handedness:e.handedness,target:this})):!c.inputState.pinching&&m<=f-u&&(c.inputState.pinching=!0,this.dispatchEvent({type:"pinchstart",handedness:e.handedness,target:this}))}else o!==null&&e.gripSpace&&(s=t.getPose(e.gripSpace,i),s!==null&&(o.matrix.fromArray(s.transform.matrix),o.matrix.decompose(o.position,o.rotation,o.scale),o.matrixWorldNeedsUpdate=!0,s.linearVelocity?(o.hasLinearVelocity=!0,o.linearVelocity.copy(s.linearVelocity)):o.hasLinearVelocity=!1,s.angularVelocity?(o.hasAngularVelocity=!0,o.angularVelocity.copy(s.angularVelocity)):o.hasAngularVelocity=!1));A!==null&&(a=t.getPose(e.targetRaySpace,i),a===null&&s!==null&&(a=s),a!==null&&(A.matrix.fromArray(a.transform.matrix),A.matrix.decompose(A.position,A.rotation,A.scale),A.matrixWorldNeedsUpdate=!0,a.linearVelocity?(A.hasLinearVelocity=!0,A.linearVelocity.copy(a.linearVelocity)):A.hasLinearVelocity=!1,a.angularVelocity?(A.hasAngularVelocity=!0,A.angularVelocity.copy(a.angularVelocity)):A.hasAngularVelocity=!1,this.dispatchEvent(Nd)))}return A!==null&&(A.visible=a!==null),o!==null&&(o.visible=s!==null),c!==null&&(c.visible=r!==null),this}_getHandJoint(e,t){if(e.joints[t.jointName]===void 0){let i=new ji;i.matrixAutoUpdate=!1,i.visible=!1,e.joints[t.jointName]=i,e.add(i)}return e.joints[t.jointName]}},jA=class n{constructor(e,t=25e-5){this.isFogExp2=!0,this.name="",this.color=new He(e),this.density=t}clone(){return new n(this.color,this.density)}toJSON(){return{type:"FogExp2",name:this.name,color:this.color.getHex(),density:this.density}}};var WA=class extends gt{constructor(){super(),this.isScene=!0,this.type="Scene",this.background=null,this.environment=null,this.fog=null,this.backgroundBlurriness=0,this.backgroundIntensity=1,this.backgroundRotation=new zt,this.environmentIntensity=1,this.environmentRotation=new zt,this.overrideMaterial=null,typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}copy(e,t){return super.copy(e,t),e.background!==null&&(this.background=e.background.clone()),e.environment!==null&&(this.environment=e.environment.clone()),e.fog!==null&&(this.fog=e.fog.clone()),this.backgroundBlurriness=e.backgroundBlurriness,this.backgroundIntensity=e.backgroundIntensity,this.backgroundRotation.copy(e.backgroundRotation),this.environmentIntensity=e.environmentIntensity,this.environmentRotation.copy(e.environmentRotation),e.overrideMaterial!==null&&(this.overrideMaterial=e.overrideMaterial.clone()),this.matrixAutoUpdate=e.matrixAutoUpdate,this}toJSON(e){let t=super.toJSON(e);return this.fog!==null&&(t.object.fog=this.fog.toJSON()),this.backgroundBlurriness>0&&(t.object.backgroundBlurriness=this.backgroundBlurriness),this.backgroundIntensity!==1&&(t.object.backgroundIntensity=this.backgroundIntensity),t.object.backgroundRotation=this.backgroundRotation.toArray(),this.environmentIntensity!==1&&(t.object.environmentIntensity=this.environmentIntensity),t.object.environmentRotation=this.environmentRotation.toArray(),t}},Us=class{constructor(e,t){this.isInterleavedBuffer=!0,this.array=e,this.stride=t,this.count=e!==void 0?e.length/t:0,this.usage=_s,this.updateRanges=[],this.version=0,this.uuid=ri()}onUploadCallback(){}set needsUpdate(e){e===!0&&this.version++}setUsage(e){return this.usage=e,this}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}copy(e){return this.array=new e.array.constructor(e.array),this.count=e.count,this.stride=e.stride,this.usage=e.usage,this}copyAt(e,t,i){e*=this.stride,i*=t.stride;for(let a=0,s=this.stride;a<s;a++)this.array[e+a]=t.array[i+a];return this}set(e,t=0){return this.array.set(e,t),this}clone(e){e.arrayBuffers===void 0&&(e.arrayBuffers={}),this.array.buffer._uuid===void 0&&(this.array.buffer._uuid=ri()),e.arrayBuffers[this.array.buffer._uuid]===void 0&&(e.arrayBuffers[this.array.buffer._uuid]=this.array.slice(0).buffer);let t=new this.array.constructor(e.arrayBuffers[this.array.buffer._uuid]),i=new this.constructor(t,this.stride);return i.setUsage(this.usage),i}onUpload(e){return this.onUploadCallback=e,this}toJSON(e){return e.arrayBuffers===void 0&&(e.arrayBuffers={}),this.array.buffer._uuid===void 0&&(this.array.buffer._uuid=ri()),e.arrayBuffers[this.array.buffer._uuid]===void 0&&(e.arrayBuffers[this.array.buffer._uuid]=Array.from(new Uint32Array(this.array.buffer))),{uuid:this.uuid,buffer:this.array.buffer._uuid,type:this.array.constructor.name,stride:this.stride}}},St=new T,ba=class n{constructor(e,t,i,a=!1){this.isInterleavedBufferAttribute=!0,this.name="",this.data=e,this.itemSize=t,this.offset=i,this.normalized=a}get count(){return this.data.count}get array(){return this.data.array}set needsUpdate(e){this.data.needsUpdate=e}applyMatrix4(e){for(let t=0,i=this.data.count;t<i;t++)St.fromBufferAttribute(this,t),St.applyMatrix4(e),this.setXYZ(t,St.x,St.y,St.z);return this}applyNormalMatrix(e){for(let t=0,i=this.count;t<i;t++)St.fromBufferAttribute(this,t),St.applyNormalMatrix(e),this.setXYZ(t,St.x,St.y,St.z);return this}transformDirection(e){for(let t=0,i=this.count;t<i;t++)St.fromBufferAttribute(this,t),St.transformDirection(e),this.setXYZ(t,St.x,St.y,St.z);return this}getComponent(e,t){let i=this.array[e*this.data.stride+this.offset+t];return this.normalized&&(i=Yt(i,this.array)),i}setComponent(e,t,i){return this.normalized&&(i=et(i,this.array)),this.data.array[e*this.data.stride+this.offset+t]=i,this}setX(e,t){return this.normalized&&(t=et(t,this.array)),this.data.array[e*this.data.stride+this.offset]=t,this}setY(e,t){return this.normalized&&(t=et(t,this.array)),this.data.array[e*this.data.stride+this.offset+1]=t,this}setZ(e,t){return this.normalized&&(t=et(t,this.array)),this.data.array[e*this.data.stride+this.offset+2]=t,this}setW(e,t){return this.normalized&&(t=et(t,this.array)),this.data.array[e*this.data.stride+this.offset+3]=t,this}getX(e){let t=this.data.array[e*this.data.stride+this.offset];return this.normalized&&(t=Yt(t,this.array)),t}getY(e){let t=this.data.array[e*this.data.stride+this.offset+1];return this.normalized&&(t=Yt(t,this.array)),t}getZ(e){let t=this.data.array[e*this.data.stride+this.offset+2];return this.normalized&&(t=Yt(t,this.array)),t}getW(e){let t=this.data.array[e*this.data.stride+this.offset+3];return this.normalized&&(t=Yt(t,this.array)),t}setXY(e,t,i){return e=e*this.data.stride+this.offset,this.normalized&&(t=et(t,this.array),i=et(i,this.array)),this.data.array[e+0]=t,this.data.array[e+1]=i,this}setXYZ(e,t,i,a){return e=e*this.data.stride+this.offset,this.normalized&&(t=et(t,this.array),i=et(i,this.array),a=et(a,this.array)),this.data.array[e+0]=t,this.data.array[e+1]=i,this.data.array[e+2]=a,this}setXYZW(e,t,i,a,s){return e=e*this.data.stride+this.offset,this.normalized&&(t=et(t,this.array),i=et(i,this.array),a=et(a,this.array),s=et(s,this.array)),this.data.array[e+0]=t,this.data.array[e+1]=i,this.data.array[e+2]=a,this.data.array[e+3]=s,this}clone(e){if(e===void 0){console.log("THREE.InterleavedBufferAttribute.clone(): Cloning an interleaved buffer attribute will de-interleave buffer data.");let t=[];for(let i=0;i<this.count;i++){let a=i*this.data.stride+this.offset;for(let s=0;s<this.itemSize;s++)t.push(this.data.array[a+s])}return new vt(new this.array.constructor(t),this.itemSize,this.normalized)}else return e.interleavedBuffers===void 0&&(e.interleavedBuffers={}),e.interleavedBuffers[this.data.uuid]===void 0&&(e.interleavedBuffers[this.data.uuid]=this.data.clone(e)),new n(e.interleavedBuffers[this.data.uuid],this.itemSize,this.offset,this.normalized)}toJSON(e){if(e===void 0){console.log("THREE.InterleavedBufferAttribute.toJSON(): Serializing an interleaved buffer attribute will de-interleave buffer data.");let t=[];for(let i=0;i<this.count;i++){let a=i*this.data.stride+this.offset;for(let s=0;s<this.itemSize;s++)t.push(this.data.array[a+s])}return{itemSize:this.itemSize,type:this.array.constructor.name,array:t,normalized:this.normalized}}else return e.interleavedBuffers===void 0&&(e.interleavedBuffers={}),e.interleavedBuffers[this.data.uuid]===void 0&&(e.interleavedBuffers[this.data.uuid]=this.data.toJSON(e)),{isInterleavedBufferAttribute:!0,itemSize:this.itemSize,data:this.data.uuid,offset:this.offset,normalized:this.normalized}}},Ns=class extends Vt{constructor(e){super(),this.isSpriteMaterial=!0,this.type="SpriteMaterial",this.color=new He(16777215),this.map=null,this.alphaMap=null,this.rotation=0,this.sizeAttenuation=!0,this.transparent=!0,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.alphaMap=e.alphaMap,this.rotation=e.rotation,this.sizeAttenuation=e.sizeAttenuation,this.fog=e.fog,this}},yn,Xn=new T,Bn=new T,xn=new T,Mn=new Ae,Zn=new Ae,Zh=new Ke,hs=new T,$n=new T,ls=new T,zc=new Ae,UA=new Ae,Vc=new Ae,KA=class extends gt{constructor(e=new Ns){if(super(),this.isSprite=!0,this.type="Sprite",yn===void 0){yn=new ut;let t=new Float32Array([-.5,-.5,0,0,0,.5,-.5,0,1,0,.5,.5,0,1,1,-.5,.5,0,0,1]),i=new Us(t,5);yn.setIndex([0,1,2,0,2,3]),yn.setAttribute("position",new ba(i,3,0,!1)),yn.setAttribute("uv",new ba(i,2,3,!1))}this.geometry=yn,this.material=e,this.center=new Ae(.5,.5),this.count=1}raycast(e,t){e.camera===null&&console.error('THREE.Sprite: "Raycaster.camera" needs to be set in order to raycast against sprites.'),Bn.setFromMatrixScale(this.matrixWorld),Zh.copy(e.camera.matrixWorld),this.modelViewMatrix.multiplyMatrices(e.camera.matrixWorldInverse,this.matrixWorld),xn.setFromMatrixPosition(this.modelViewMatrix),e.camera.isPerspectiveCamera&&this.material.sizeAttenuation===!1&&Bn.multiplyScalar(-xn.z);let i=this.material.rotation,a,s;i!==0&&(s=Math.cos(i),a=Math.sin(i));let r=this.center;ds(hs.set(-.5,-.5,0),xn,r,Bn,a,s),ds($n.set(.5,-.5,0),xn,r,Bn,a,s),ds(ls.set(.5,.5,0),xn,r,Bn,a,s),zc.set(0,0),UA.set(1,0),Vc.set(1,1);let A=e.ray.intersectTriangle(hs,$n,ls,!1,Xn);if(A===null&&(ds($n.set(-.5,.5,0),xn,r,Bn,a,s),UA.set(0,1),A=e.ray.intersectTriangle(hs,ls,$n,!1,Xn),A===null))return;let o=e.ray.origin.distanceTo(Xn);o<e.near||o>e.far||t.push({distance:o,point:Xn.clone(),uv:Ei.getInterpolation(Xn,hs,$n,ls,zc,UA,Vc,new Ae),face:null,object:this})}copy(e,t){return super.copy(e,t),e.center!==void 0&&this.center.copy(e.center),this.material=e.material,this}};function ds(n,e,t,i,a,s){Mn.subVectors(n,t).addScalar(.5).multiply(i),a!==void 0?(Zn.x=s*Mn.x-a*Mn.y,Zn.y=a*Mn.x+s*Mn.y):Zn.copy(Mn),n.copy(e),n.x+=Zn.x,n.y+=Zn.y,n.applyMatrix4(Zh)}var Ps=class extends Bt{constructor(e=null,t=1,i=1,a,s,r,A,o,c=Dt,h=Dt,l,m){super(null,r,A,o,c,h,a,s,l,m),this.isDataTexture=!0,this.image={data:e,width:t,height:i},this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}};var Ia=class extends vt{constructor(e,t,i,a=1){super(e,t,i),this.isInstancedBufferAttribute=!0,this.meshPerAttribute=a}copy(e){return super.copy(e),this.meshPerAttribute=e.meshPerAttribute,this}toJSON(){let e=super.toJSON();return e.meshPerAttribute=this.meshPerAttribute,e.isInstancedBufferAttribute=!0,e}},Sn=new Ke,qc=new Ke,fs=[],jc=new ci,Pd=new Ke,ea=new Qt,ta=new hi,JA=class extends Qt{constructor(e,t,i){super(e,t),this.isInstancedMesh=!0,this.instanceMatrix=new Ia(new Float32Array(i*16),16),this.instanceColor=null,this.morphTexture=null,this.count=i,this.boundingBox=null,this.boundingSphere=null;for(let a=0;a<i;a++)this.setMatrixAt(a,Pd)}computeBoundingBox(){let e=this.geometry,t=this.count;this.boundingBox===null&&(this.boundingBox=new ci),e.boundingBox===null&&e.computeBoundingBox(),this.boundingBox.makeEmpty();for(let i=0;i<t;i++)this.getMatrixAt(i,Sn),jc.copy(e.boundingBox).applyMatrix4(Sn),this.boundingBox.union(jc)}computeBoundingSphere(){let e=this.geometry,t=this.count;this.boundingSphere===null&&(this.boundingSphere=new hi),e.boundingSphere===null&&e.computeBoundingSphere(),this.boundingSphere.makeEmpty();for(let i=0;i<t;i++)this.getMatrixAt(i,Sn),ta.copy(e.boundingSphere).applyMatrix4(Sn),this.boundingSphere.union(ta)}copy(e,t){return super.copy(e,t),this.instanceMatrix.copy(e.instanceMatrix),e.morphTexture!==null&&(this.morphTexture=e.morphTexture.clone()),e.instanceColor!==null&&(this.instanceColor=e.instanceColor.clone()),this.count=e.count,e.boundingBox!==null&&(this.boundingBox=e.boundingBox.clone()),e.boundingSphere!==null&&(this.boundingSphere=e.boundingSphere.clone()),this}getColorAt(e,t){t.fromArray(this.instanceColor.array,e*3)}getMatrixAt(e,t){t.fromArray(this.instanceMatrix.array,e*16)}getMorphAt(e,t){let i=t.morphTargetInfluences,a=this.morphTexture.source.data.data,s=i.length+1,r=e*s+1;for(let A=0;A<i.length;A++)i[A]=a[r+A]}raycast(e,t){let i=this.matrixWorld,a=this.count;if(ea.geometry=this.geometry,ea.material=this.material,ea.material!==void 0&&(this.boundingSphere===null&&this.computeBoundingSphere(),ta.copy(this.boundingSphere),ta.applyMatrix4(i),e.ray.intersectsSphere(ta)!==!1))for(let s=0;s<a;s++){this.getMatrixAt(s,Sn),qc.multiplyMatrices(i,Sn),ea.matrixWorld=qc,ea.raycast(e,fs);for(let r=0,A=fs.length;r<A;r++){let o=fs[r];o.instanceId=s,o.object=this,t.push(o)}fs.length=0}}setColorAt(e,t){this.instanceColor===null&&(this.instanceColor=new Ia(new Float32Array(this.instanceMatrix.count*3).fill(1),3)),t.toArray(this.instanceColor.array,e*3)}setMatrixAt(e,t){t.toArray(this.instanceMatrix.array,e*16)}setMorphAt(e,t){let i=t.morphTargetInfluences,a=i.length+1;this.morphTexture===null&&(this.morphTexture=new Ps(new Float32Array(a*this.count),a,this.count,yr,ti));let s=this.morphTexture.source.data.data,r=0;for(let c=0;c<i.length;c++)r+=i[c];let A=this.geometry.morphTargetsRelative?1:1-r,o=a*e;s[o]=A,s.set(i,o+1)}updateMorphTargets(){}dispose(){this.dispatchEvent({type:"dispose"}),this.morphTexture!==null&&(this.morphTexture.dispose(),this.morphTexture=null)}},NA=new T,kd=new T,Ld=new ze,ai=class{constructor(e=new T(1,0,0),t=0){this.isPlane=!0,this.normal=e,this.constant=t}set(e,t){return this.normal.copy(e),this.constant=t,this}setComponents(e,t,i,a){return this.normal.set(e,t,i),this.constant=a,this}setFromNormalAndCoplanarPoint(e,t){return this.normal.copy(e),this.constant=-t.dot(this.normal),this}setFromCoplanarPoints(e,t,i){let a=NA.subVectors(i,t).cross(kd.subVectors(e,t)).normalize();return this.setFromNormalAndCoplanarPoint(a,e),this}copy(e){return this.normal.copy(e.normal),this.constant=e.constant,this}normalize(){let e=1/this.normal.length();return this.normal.multiplyScalar(e),this.constant*=e,this}negate(){return this.constant*=-1,this.normal.negate(),this}distanceToPoint(e){return this.normal.dot(e)+this.constant}distanceToSphere(e){return this.distanceToPoint(e.center)-e.radius}projectPoint(e,t){return t.copy(e).addScaledVector(this.normal,-this.distanceToPoint(e))}intersectLine(e,t){let i=e.delta(NA),a=this.normal.dot(i);if(a===0)return this.distanceToPoint(e.start)===0?t.copy(e.start):null;let s=-(e.start.dot(this.normal)+this.constant)/a;return s<0||s>1?null:t.copy(e.start).addScaledVector(i,s)}intersectsLine(e){let t=this.distanceToPoint(e.start),i=this.distanceToPoint(e.end);return t<0&&i>0||i<0&&t>0}intersectsBox(e){return e.intersectsPlane(this)}intersectsSphere(e){return e.intersectsPlane(this)}coplanarPoint(e){return e.copy(this.normal).multiplyScalar(-this.constant)}applyMatrix4(e,t){let i=t||Ld.getNormalMatrix(e),a=this.coplanarPoint(NA).applyMatrix4(e),s=this.normal.applyMatrix3(i).normalize();return this.constant=-a.dot(s),this}translate(e){return this.constant-=e.dot(this.normal),this}equals(e){return e.normal.equals(this.normal)&&e.constant===this.constant}clone(){return new this.constructor().copy(this)}},Vi=new hi,Od=new Ae(.5,.5),us=new T,Un=class{constructor(e=new ai,t=new ai,i=new ai,a=new ai,s=new ai,r=new ai){this.planes=[e,t,i,a,s,r]}set(e,t,i,a,s,r){let A=this.planes;return A[0].copy(e),A[1].copy(t),A[2].copy(i),A[3].copy(a),A[4].copy(s),A[5].copy(r),this}copy(e){let t=this.planes;for(let i=0;i<6;i++)t[i].copy(e.planes[i]);return this}setFromProjectionMatrix(e,t=Xt,i=!1){let a=this.planes,s=e.elements,r=s[0],A=s[1],o=s[2],c=s[3],h=s[4],l=s[5],m=s[6],f=s[7],u=s[8],p=s[9],g=s[10],d=s[11],b=s[12],E=s[13],I=s[14],C=s[15];if(a[0].setComponents(c-r,f-h,d-u,C-b).normalize(),a[1].setComponents(c+r,f+h,d+u,C+b).normalize(),a[2].setComponents(c+A,f+l,d+p,C+E).normalize(),a[3].setComponents(c-A,f-l,d-p,C-E).normalize(),i)a[4].setComponents(o,m,g,I).normalize(),a[5].setComponents(c-o,f-m,d-g,C-I).normalize();else if(a[4].setComponents(c-o,f-m,d-g,C-I).normalize(),t===Xt)a[5].setComponents(c+o,f+m,d+g,C+I).normalize();else if(t===ha)a[5].setComponents(o,m,g,I).normalize();else throw new Error("THREE.Frustum.setFromProjectionMatrix(): Invalid coordinate system: "+t);return this}intersectsObject(e){if(e.boundingSphere!==void 0)e.boundingSphere===null&&e.computeBoundingSphere(),Vi.copy(e.boundingSphere).applyMatrix4(e.matrixWorld);else{let t=e.geometry;t.boundingSphere===null&&t.computeBoundingSphere(),Vi.copy(t.boundingSphere).applyMatrix4(e.matrixWorld)}return this.intersectsSphere(Vi)}intersectsSprite(e){Vi.center.set(0,0,0);let t=Od.distanceTo(e.center);return Vi.radius=.7071067811865476+t,Vi.applyMatrix4(e.matrixWorld),this.intersectsSphere(Vi)}intersectsSphere(e){let t=this.planes,i=e.center,a=-e.radius;for(let s=0;s<6;s++)if(t[s].distanceToPoint(i)<a)return!1;return!0}intersectsBox(e){let t=this.planes;for(let i=0;i<6;i++){let a=t[i];if(us.x=a.normal.x>0?e.max.x:e.min.x,us.y=a.normal.y>0?e.max.y:e.min.y,us.z=a.normal.z>0?e.max.z:e.min.z,a.distanceToPoint(us)<0)return!1}return!0}containsPoint(e){let t=this.planes;for(let i=0;i<6;i++)if(t[i].distanceToPoint(e)<0)return!1;return!0}clone(){return new this.constructor().copy(this)}};var Ea=class extends Vt{constructor(e){super(),this.isLineBasicMaterial=!0,this.type="LineBasicMaterial",this.color=new He(16777215),this.map=null,this.linewidth=1,this.linecap="round",this.linejoin="round",this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.linewidth=e.linewidth,this.linecap=e.linecap,this.linejoin=e.linejoin,this.fog=e.fog,this}},ks=new T,Ls=new T,Wc=new Ke,ia=new Yi,gs=new hi,PA=new T,Kc=new T,Os=class extends gt{constructor(e=new ut,t=new Ea){super(),this.isLine=!0,this.type="Line",this.geometry=e,this.material=t,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}computeLineDistances(){let e=this.geometry;if(e.index===null){let t=e.attributes.position,i=[0];for(let a=1,s=t.count;a<s;a++)ks.fromBufferAttribute(t,a-1),Ls.fromBufferAttribute(t,a),i[a]=i[a-1],i[a]+=ks.distanceTo(Ls);e.setAttribute("lineDistance",new Je(i,1))}else console.warn("THREE.Line.computeLineDistances(): Computation only possible with non-indexed BufferGeometry.");return this}raycast(e,t){let i=this.geometry,a=this.matrixWorld,s=e.params.Line.threshold,r=i.drawRange;if(i.boundingSphere===null&&i.computeBoundingSphere(),gs.copy(i.boundingSphere),gs.applyMatrix4(a),gs.radius+=s,e.ray.intersectsSphere(gs)===!1)return;Wc.copy(a).invert(),ia.copy(e.ray).applyMatrix4(Wc);let A=s/((this.scale.x+this.scale.y+this.scale.z)/3),o=A*A,c=this.isLineSegments?2:1,h=i.index,m=i.attributes.position;if(h!==null){let f=Math.max(0,r.start),u=Math.min(h.count,r.start+r.count);for(let p=f,g=u-1;p<g;p+=c){let d=h.getX(p),b=h.getX(p+1),E=ps(this,e,ia,o,d,b,p);E&&t.push(E)}if(this.isLineLoop){let p=h.getX(u-1),g=h.getX(f),d=ps(this,e,ia,o,p,g,u-1);d&&t.push(d)}}else{let f=Math.max(0,r.start),u=Math.min(m.count,r.start+r.count);for(let p=f,g=u-1;p<g;p+=c){let d=ps(this,e,ia,o,p,p+1,p);d&&t.push(d)}if(this.isLineLoop){let p=ps(this,e,ia,o,u-1,f,u-1);p&&t.push(p)}}}updateMorphTargets(){let t=this.geometry.morphAttributes,i=Object.keys(t);if(i.length>0){let a=t[i[0]];if(a!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let s=0,r=a.length;s<r;s++){let A=a[s].name||String(s);this.morphTargetInfluences.push(0),this.morphTargetDictionary[A]=s}}}}};function ps(n,e,t,i,a,s,r){let A=n.geometry.attributes.position;if(ks.fromBufferAttribute(A,a),Ls.fromBufferAttribute(A,s),t.distanceSqToSegment(ks,Ls,PA,Kc)>i)return;PA.applyMatrix4(n.matrixWorld);let c=e.ray.origin.distanceTo(PA);if(!(c<e.near||c>e.far))return{distance:c,point:Kc.clone().applyMatrix4(n.matrixWorld),index:r,face:null,faceIndex:null,barycoord:null,object:n}}var Jc=new T,Yc=new T,Gs=class extends Os{constructor(e,t){super(e,t),this.isLineSegments=!0,this.type="LineSegments"}computeLineDistances(){let e=this.geometry;if(e.index===null){let t=e.attributes.position,i=[];for(let a=0,s=t.count;a<s;a+=2)Jc.fromBufferAttribute(t,a),Yc.fromBufferAttribute(t,a+1),i[a]=a===0?0:i[a-1],i[a+1]=i[a]+Jc.distanceTo(Yc);e.setAttribute("lineDistance",new Je(i,1))}else console.warn("THREE.LineSegments.computeLineDistances(): Computation only possible with non-indexed BufferGeometry.");return this}};var Hs=class extends Vt{constructor(e){super(),this.isPointsMaterial=!0,this.type="PointsMaterial",this.color=new He(16777215),this.map=null,this.alphaMap=null,this.size=1,this.sizeAttenuation=!0,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.alphaMap=e.alphaMap,this.size=e.size,this.sizeAttenuation=e.sizeAttenuation,this.fog=e.fog,this}},Xc=new Ke,YA=new Yi,ms=new hi,bs=new T,XA=class extends gt{constructor(e=new ut,t=new Hs){super(),this.isPoints=!0,this.type="Points",this.geometry=e,this.material=t,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}raycast(e,t){let i=this.geometry,a=this.matrixWorld,s=e.params.Points.threshold,r=i.drawRange;if(i.boundingSphere===null&&i.computeBoundingSphere(),ms.copy(i.boundingSphere),ms.applyMatrix4(a),ms.radius+=s,e.ray.intersectsSphere(ms)===!1)return;Xc.copy(a).invert(),YA.copy(e.ray).applyMatrix4(Xc);let A=s/((this.scale.x+this.scale.y+this.scale.z)/3),o=A*A,c=i.index,l=i.attributes.position;if(c!==null){let m=Math.max(0,r.start),f=Math.min(c.count,r.start+r.count);for(let u=m,p=f;u<p;u++){let g=c.getX(u);bs.fromBufferAttribute(l,g),Zc(bs,g,o,a,e,t,this)}}else{let m=Math.max(0,r.start),f=Math.min(l.count,r.start+r.count);for(let u=m,p=f;u<p;u++)bs.fromBufferAttribute(l,u),Zc(bs,u,o,a,e,t,this)}}updateMorphTargets(){let t=this.geometry.morphAttributes,i=Object.keys(t);if(i.length>0){let a=t[i[0]];if(a!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let s=0,r=a.length;s<r;s++){let A=a[s].name||String(s);this.morphTargetInfluences.push(0),this.morphTargetDictionary[A]=s}}}}};function Zc(n,e,t,i,a,s,r){let A=YA.distanceSqToPoint(n);if(A<t){let o=new T;YA.closestPointToPoint(n,o),o.applyMatrix4(i);let c=a.ray.origin.distanceTo(o);if(c<a.near||c>a.far)return;s.push({distance:c,distanceToRay:Math.sqrt(A),point:o,index:e,face:null,faceIndex:null,barycoord:null,object:r})}}var ZA=class extends Bt{constructor(e,t,i,a,s,r,A,o,c,h,l,m){super(null,r,A,o,c,h,a,s,l,m),this.isCompressedTexture=!0,this.image={width:t,height:i},this.mipmaps=e,this.flipY=!1,this.generateMipmaps=!1}};var $A=class extends Bt{constructor(e,t,i,a,s,r,A,o,c){super(e,t,i,a,s,r,A,o,c),this.isCanvasTexture=!0,this.needsUpdate=!0}},Ca=class extends Bt{constructor(e,t,i=ki,a,s,r,A=Dt,o=Dt,c,h=wn,l=1){if(h!==wn&&h!==Gn)throw new Error("DepthTexture format must be either THREE.DepthFormat or THREE.DepthStencilFormat");let m={width:e,height:t,depth:l};super(m,a,s,r,A,o,h,i,c),this.isDepthTexture=!0,this.flipY=!1,this.generateMipmaps=!1,this.compareFunction=null}copy(e){return super.copy(e),this.source=new Qn(Object.assign({},e.image)),this.compareFunction=e.compareFunction,this}toJSON(e){let t=super.toJSON(e);return this.compareFunction!==null&&(t.compareFunction=this.compareFunction),t}},ya=class extends Bt{constructor(e=null){super(),this.sourceTexture=e,this.isExternalTexture=!0}copy(e){return super.copy(e),this.sourceTexture=e.sourceTexture,this}};var eo=class n extends ut{constructor(e=1,t=32,i=0,a=Math.PI*2){super(),this.type="CircleGeometry",this.parameters={radius:e,segments:t,thetaStart:i,thetaLength:a},t=Math.max(3,t);let s=[],r=[],A=[],o=[],c=new T,h=new Ae;r.push(0,0,0),A.push(0,0,1),o.push(.5,.5);for(let l=0,m=3;l<=t;l++,m+=3){let f=i+l/t*a;c.x=e*Math.cos(f),c.y=e*Math.sin(f),r.push(c.x,c.y,c.z),A.push(0,0,1),h.x=(r[m]/e+1)/2,h.y=(r[m+1]/e+1)/2,o.push(h.x,h.y)}for(let l=1;l<=t;l++)s.push(l,l+1,0);this.setIndex(s),this.setAttribute("position",new Je(r,3)),this.setAttribute("normal",new Je(A,3)),this.setAttribute("uv",new Je(o,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new n(e.radius,e.segments,e.thetaStart,e.thetaLength)}},zs=class n extends ut{constructor(e=1,t=1,i=1,a=32,s=1,r=!1,A=0,o=Math.PI*2){super(),this.type="CylinderGeometry",this.parameters={radiusTop:e,radiusBottom:t,height:i,radialSegments:a,heightSegments:s,openEnded:r,thetaStart:A,thetaLength:o};let c=this;a=Math.floor(a),s=Math.floor(s);let h=[],l=[],m=[],f=[],u=0,p=[],g=i/2,d=0;b(),r===!1&&(e>0&&E(!0),t>0&&E(!1)),this.setIndex(h),this.setAttribute("position",new Je(l,3)),this.setAttribute("normal",new Je(m,3)),this.setAttribute("uv",new Je(f,2));function b(){let I=new T,C=new T,x=0,v=(t-e)/i;for(let _=0;_<=s;_++){let M=[],B=_/s,D=B*(t-e)+e;for(let R=0;R<=a;R++){let P=R/a,G=P*o+A,O=Math.sin(G),k=Math.cos(G);C.x=D*O,C.y=-B*i+g,C.z=D*k,l.push(C.x,C.y,C.z),I.set(O,v,k).normalize(),m.push(I.x,I.y,I.z),f.push(P,1-B),M.push(u++)}p.push(M)}for(let _=0;_<a;_++)for(let M=0;M<s;M++){let B=p[M][_],D=p[M+1][_],R=p[M+1][_+1],P=p[M][_+1];(e>0||M!==0)&&(h.push(B,D,P),x+=3),(t>0||M!==s-1)&&(h.push(D,R,P),x+=3)}c.addGroup(d,x,0),d+=x}function E(I){let C=u,x=new Ae,v=new T,_=0,M=I===!0?e:t,B=I===!0?1:-1;for(let R=1;R<=a;R++)l.push(0,g*B,0),m.push(0,B,0),f.push(.5,.5),u++;let D=u;for(let R=0;R<=a;R++){let G=R/a*o+A,O=Math.cos(G),k=Math.sin(G);v.x=M*k,v.y=g*B,v.z=M*O,l.push(v.x,v.y,v.z),m.push(0,B,0),x.x=O*.5+.5,x.y=k*.5*B+.5,f.push(x.x,x.y),u++}for(let R=0;R<a;R++){let P=C+R,G=D+R;I===!0?h.push(G,G+1,P):h.push(G+1,G,P),_+=3}c.addGroup(d,_,I===!0?1:2),d+=_}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new n(e.radiusTop,e.radiusBottom,e.height,e.radialSegments,e.heightSegments,e.openEnded,e.thetaStart,e.thetaLength)}},to=class n extends zs{constructor(e=1,t=1,i=32,a=1,s=!1,r=0,A=Math.PI*2){super(0,e,t,i,a,s,r,A),this.type="ConeGeometry",this.parameters={radius:e,height:t,radialSegments:i,heightSegments:a,openEnded:s,thetaStart:r,thetaLength:A}}static fromJSON(e){return new n(e.radius,e.height,e.radialSegments,e.heightSegments,e.openEnded,e.thetaStart,e.thetaLength)}},Ba=class n extends ut{constructor(e=[],t=[],i=1,a=0){super(),this.type="PolyhedronGeometry",this.parameters={vertices:e,indices:t,radius:i,detail:a};let s=[],r=[];A(a),c(i),h(),this.setAttribute("position",new Je(s,3)),this.setAttribute("normal",new Je(s.slice(),3)),this.setAttribute("uv",new Je(r,2)),a===0?this.computeVertexNormals():this.normalizeNormals();function A(b){let E=new T,I=new T,C=new T;for(let x=0;x<t.length;x+=3)f(t[x+0],E),f(t[x+1],I),f(t[x+2],C),o(E,I,C,b)}function o(b,E,I,C){let x=C+1,v=[];for(let _=0;_<=x;_++){v[_]=[];let M=b.clone().lerp(I,_/x),B=E.clone().lerp(I,_/x),D=x-_;for(let R=0;R<=D;R++)R===0&&_===x?v[_][R]=M:v[_][R]=M.clone().lerp(B,R/D)}for(let _=0;_<x;_++)for(let M=0;M<2*(x-_)-1;M++){let B=Math.floor(M/2);M%2===0?(m(v[_][B+1]),m(v[_+1][B]),m(v[_][B])):(m(v[_][B+1]),m(v[_+1][B+1]),m(v[_+1][B]))}}function c(b){let E=new T;for(let I=0;I<s.length;I+=3)E.x=s[I+0],E.y=s[I+1],E.z=s[I+2],E.normalize().multiplyScalar(b),s[I+0]=E.x,s[I+1]=E.y,s[I+2]=E.z}function h(){let b=new T;for(let E=0;E<s.length;E+=3){b.x=s[E+0],b.y=s[E+1],b.z=s[E+2];let I=g(b)/2/Math.PI+.5,C=d(b)/Math.PI+.5;r.push(I,1-C)}u(),l()}function l(){for(let b=0;b<r.length;b+=6){let E=r[b+0],I=r[b+2],C=r[b+4],x=Math.max(E,I,C),v=Math.min(E,I,C);x>.9&&v<.1&&(E<.2&&(r[b+0]+=1),I<.2&&(r[b+2]+=1),C<.2&&(r[b+4]+=1))}}function m(b){s.push(b.x,b.y,b.z)}function f(b,E){let I=b*3;E.x=e[I+0],E.y=e[I+1],E.z=e[I+2]}function u(){let b=new T,E=new T,I=new T,C=new T,x=new Ae,v=new Ae,_=new Ae;for(let M=0,B=0;M<s.length;M+=9,B+=6){b.set(s[M+0],s[M+1],s[M+2]),E.set(s[M+3],s[M+4],s[M+5]),I.set(s[M+6],s[M+7],s[M+8]),x.set(r[B+0],r[B+1]),v.set(r[B+2],r[B+3]),_.set(r[B+4],r[B+5]),C.copy(b).add(E).add(I).divideScalar(3);let D=g(C);p(x,B+0,b,D),p(v,B+2,E,D),p(_,B+4,I,D)}}function p(b,E,I,C){C<0&&b.x===1&&(r[E]=b.x-1),I.x===0&&I.z===0&&(r[E]=C/2/Math.PI+.5)}function g(b){return Math.atan2(b.z,-b.x)}function d(b){return Math.atan2(-b.y,Math.sqrt(b.x*b.x+b.z*b.z))}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new n(e.vertices,e.indices,e.radius,e.details)}};var kt=class{constructor(){this.type="Curve",this.arcLengthDivisions=200,this.needsUpdate=!1,this.cacheArcLengths=null}getPoint(){console.warn("THREE.Curve: .getPoint() not implemented.")}getPointAt(e,t){let i=this.getUtoTmapping(e);return this.getPoint(i,t)}getPoints(e=5){let t=[];for(let i=0;i<=e;i++)t.push(this.getPoint(i/e));return t}getSpacedPoints(e=5){let t=[];for(let i=0;i<=e;i++)t.push(this.getPointAt(i/e));return t}getLength(){let e=this.getLengths();return e[e.length-1]}getLengths(e=this.arcLengthDivisions){if(this.cacheArcLengths&&this.cacheArcLengths.length===e+1&&!this.needsUpdate)return this.cacheArcLengths;this.needsUpdate=!1;let t=[],i,a=this.getPoint(0),s=0;t.push(0);for(let r=1;r<=e;r++)i=this.getPoint(r/e),s+=i.distanceTo(a),t.push(s),a=i;return this.cacheArcLengths=t,t}updateArcLengths(){this.needsUpdate=!0,this.getLengths()}getUtoTmapping(e,t=null){let i=this.getLengths(),a=0,s=i.length,r;t?r=t:r=e*i[s-1];let A=0,o=s-1,c;for(;A<=o;)if(a=Math.floor(A+(o-A)/2),c=i[a]-r,c<0)A=a+1;else if(c>0)o=a-1;else{o=a;break}if(a=o,i[a]===r)return a/(s-1);let h=i[a],m=i[a+1]-h,f=(r-h)/m;return(a+f)/(s-1)}getTangent(e,t){let a=e-1e-4,s=e+1e-4;a<0&&(a=0),s>1&&(s=1);let r=this.getPoint(a),A=this.getPoint(s),o=t||(r.isVector2?new Ae:new T);return o.copy(A).sub(r).normalize(),o}getTangentAt(e,t){let i=this.getUtoTmapping(e);return this.getTangent(i,t)}computeFrenetFrames(e,t=!1){let i=new T,a=[],s=[],r=[],A=new T,o=new Ke;for(let f=0;f<=e;f++){let u=f/e;a[f]=this.getTangentAt(u,new T)}s[0]=new T,r[0]=new T;let c=Number.MAX_VALUE,h=Math.abs(a[0].x),l=Math.abs(a[0].y),m=Math.abs(a[0].z);h<=c&&(c=h,i.set(1,0,0)),l<=c&&(c=l,i.set(0,1,0)),m<=c&&i.set(0,0,1),A.crossVectors(a[0],i).normalize(),s[0].crossVectors(a[0],A),r[0].crossVectors(a[0],s[0]);for(let f=1;f<=e;f++){if(s[f]=s[f-1].clone(),r[f]=r[f-1].clone(),A.crossVectors(a[f-1],a[f]),A.length()>Number.EPSILON){A.normalize();let u=Math.acos(je(a[f-1].dot(a[f]),-1,1));s[f].applyMatrix4(o.makeRotationAxis(A,u))}r[f].crossVectors(a[f],s[f])}if(t===!0){let f=Math.acos(je(s[0].dot(s[e]),-1,1));f/=e,a[0].dot(A.crossVectors(s[0],s[e]))>0&&(f=-f);for(let u=1;u<=e;u++)s[u].applyMatrix4(o.makeRotationAxis(a[u],f*u)),r[u].crossVectors(a[u],s[u])}return{tangents:a,normals:s,binormals:r}}clone(){return new this.constructor().copy(this)}copy(e){return this.arcLengthDivisions=e.arcLengthDivisions,this}toJSON(){let e={metadata:{version:4.7,type:"Curve",generator:"Curve.toJSON"}};return e.arcLengthDivisions=this.arcLengthDivisions,e.type=this.type,e}fromJSON(e){return this.arcLengthDivisions=e.arcLengthDivisions,this}},Nn=class extends kt{constructor(e=0,t=0,i=1,a=1,s=0,r=Math.PI*2,A=!1,o=0){super(),this.isEllipseCurve=!0,this.type="EllipseCurve",this.aX=e,this.aY=t,this.xRadius=i,this.yRadius=a,this.aStartAngle=s,this.aEndAngle=r,this.aClockwise=A,this.aRotation=o}getPoint(e,t=new Ae){let i=t,a=Math.PI*2,s=this.aEndAngle-this.aStartAngle,r=Math.abs(s)<Number.EPSILON;for(;s<0;)s+=a;for(;s>a;)s-=a;s<Number.EPSILON&&(r?s=0:s=a),this.aClockwise===!0&&!r&&(s===a?s=-a:s=s-a);let A=this.aStartAngle+e*s,o=this.aX+this.xRadius*Math.cos(A),c=this.aY+this.yRadius*Math.sin(A);if(this.aRotation!==0){let h=Math.cos(this.aRotation),l=Math.sin(this.aRotation),m=o-this.aX,f=c-this.aY;o=m*h-f*l+this.aX,c=m*l+f*h+this.aY}return i.set(o,c)}copy(e){return super.copy(e),this.aX=e.aX,this.aY=e.aY,this.xRadius=e.xRadius,this.yRadius=e.yRadius,this.aStartAngle=e.aStartAngle,this.aEndAngle=e.aEndAngle,this.aClockwise=e.aClockwise,this.aRotation=e.aRotation,this}toJSON(){let e=super.toJSON();return e.aX=this.aX,e.aY=this.aY,e.xRadius=this.xRadius,e.yRadius=this.yRadius,e.aStartAngle=this.aStartAngle,e.aEndAngle=this.aEndAngle,e.aClockwise=this.aClockwise,e.aRotation=this.aRotation,e}fromJSON(e){return super.fromJSON(e),this.aX=e.aX,this.aY=e.aY,this.xRadius=e.xRadius,this.yRadius=e.yRadius,this.aStartAngle=e.aStartAngle,this.aEndAngle=e.aEndAngle,this.aClockwise=e.aClockwise,this.aRotation=e.aRotation,this}},Vs=class extends Nn{constructor(e,t,i,a,s,r){super(e,t,i,i,a,s,r),this.isArcCurve=!0,this.type="ArcCurve"}};function Vo(){let n=0,e=0,t=0,i=0;function a(s,r,A,o){n=s,e=A,t=-3*s+3*r-2*A-o,i=2*s-2*r+A+o}return{initCatmullRom:function(s,r,A,o,c){a(r,A,c*(A-s),c*(o-r))},initNonuniformCatmullRom:function(s,r,A,o,c,h,l){let m=(r-s)/c-(A-s)/(c+h)+(A-r)/h,f=(A-r)/h-(o-r)/(h+l)+(o-A)/l;m*=h,f*=h,a(r,A,m,f)},calc:function(s){let r=s*s,A=r*s;return n+e*s+t*r+i*A}}}var Is=new T,kA=new Vo,LA=new Vo,OA=new Vo,qs=class extends kt{constructor(e=[],t=!1,i="centripetal",a=.5){super(),this.isCatmullRomCurve3=!0,this.type="CatmullRomCurve3",this.points=e,this.closed=t,this.curveType=i,this.tension=a}getPoint(e,t=new T){let i=t,a=this.points,s=a.length,r=(s-(this.closed?0:1))*e,A=Math.floor(r),o=r-A;this.closed?A+=A>0?0:(Math.floor(Math.abs(A)/s)+1)*s:o===0&&A===s-1&&(A=s-2,o=1);let c,h;this.closed||A>0?c=a[(A-1)%s]:(Is.subVectors(a[0],a[1]).add(a[0]),c=Is);let l=a[A%s],m=a[(A+1)%s];if(this.closed||A+2<s?h=a[(A+2)%s]:(Is.subVectors(a[s-1],a[s-2]).add(a[s-1]),h=Is),this.curveType==="centripetal"||this.curveType==="chordal"){let f=this.curveType==="chordal"?.5:.25,u=Math.pow(c.distanceToSquared(l),f),p=Math.pow(l.distanceToSquared(m),f),g=Math.pow(m.distanceToSquared(h),f);p<1e-4&&(p=1),u<1e-4&&(u=p),g<1e-4&&(g=p),kA.initNonuniformCatmullRom(c.x,l.x,m.x,h.x,u,p,g),LA.initNonuniformCatmullRom(c.y,l.y,m.y,h.y,u,p,g),OA.initNonuniformCatmullRom(c.z,l.z,m.z,h.z,u,p,g)}else this.curveType==="catmullrom"&&(kA.initCatmullRom(c.x,l.x,m.x,h.x,this.tension),LA.initCatmullRom(c.y,l.y,m.y,h.y,this.tension),OA.initCatmullRom(c.z,l.z,m.z,h.z,this.tension));return i.set(kA.calc(o),LA.calc(o),OA.calc(o)),i}copy(e){super.copy(e),this.points=[];for(let t=0,i=e.points.length;t<i;t++){let a=e.points[t];this.points.push(a.clone())}return this.closed=e.closed,this.curveType=e.curveType,this.tension=e.tension,this}toJSON(){let e=super.toJSON();e.points=[];for(let t=0,i=this.points.length;t<i;t++){let a=this.points[t];e.points.push(a.toArray())}return e.closed=this.closed,e.curveType=this.curveType,e.tension=this.tension,e}fromJSON(e){super.fromJSON(e),this.points=[];for(let t=0,i=e.points.length;t<i;t++){let a=e.points[t];this.points.push(new T().fromArray(a))}return this.closed=e.closed,this.curveType=e.curveType,this.tension=e.tension,this}};function $c(n,e,t,i,a){let s=(i-e)*.5,r=(a-t)*.5,A=n*n,o=n*A;return(2*t-2*i+s+r)*o+(-3*t+3*i-2*s-r)*A+s*n+t}function Gd(n,e){let t=1-n;return t*t*e}function Hd(n,e){return 2*(1-n)*n*e}function zd(n,e){return n*n*e}function ra(n,e,t,i){return Gd(n,e)+Hd(n,t)+zd(n,i)}function Vd(n,e){let t=1-n;return t*t*t*e}function qd(n,e){let t=1-n;return 3*t*t*n*e}function jd(n,e){return 3*(1-n)*n*n*e}function Wd(n,e){return n*n*n*e}function Aa(n,e,t,i,a){return Vd(n,e)+qd(n,t)+jd(n,i)+Wd(n,a)}var xa=class extends kt{constructor(e=new Ae,t=new Ae,i=new Ae,a=new Ae){super(),this.isCubicBezierCurve=!0,this.type="CubicBezierCurve",this.v0=e,this.v1=t,this.v2=i,this.v3=a}getPoint(e,t=new Ae){let i=t,a=this.v0,s=this.v1,r=this.v2,A=this.v3;return i.set(Aa(e,a.x,s.x,r.x,A.x),Aa(e,a.y,s.y,r.y,A.y)),i}copy(e){return super.copy(e),this.v0.copy(e.v0),this.v1.copy(e.v1),this.v2.copy(e.v2),this.v3.copy(e.v3),this}toJSON(){let e=super.toJSON();return e.v0=this.v0.toArray(),e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e.v3=this.v3.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v0.fromArray(e.v0),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this.v3.fromArray(e.v3),this}},js=class extends kt{constructor(e=new T,t=new T,i=new T,a=new T){super(),this.isCubicBezierCurve3=!0,this.type="CubicBezierCurve3",this.v0=e,this.v1=t,this.v2=i,this.v3=a}getPoint(e,t=new T){let i=t,a=this.v0,s=this.v1,r=this.v2,A=this.v3;return i.set(Aa(e,a.x,s.x,r.x,A.x),Aa(e,a.y,s.y,r.y,A.y),Aa(e,a.z,s.z,r.z,A.z)),i}copy(e){return super.copy(e),this.v0.copy(e.v0),this.v1.copy(e.v1),this.v2.copy(e.v2),this.v3.copy(e.v3),this}toJSON(){let e=super.toJSON();return e.v0=this.v0.toArray(),e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e.v3=this.v3.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v0.fromArray(e.v0),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this.v3.fromArray(e.v3),this}},Ma=class extends kt{constructor(e=new Ae,t=new Ae){super(),this.isLineCurve=!0,this.type="LineCurve",this.v1=e,this.v2=t}getPoint(e,t=new Ae){let i=t;return e===1?i.copy(this.v2):(i.copy(this.v2).sub(this.v1),i.multiplyScalar(e).add(this.v1)),i}getPointAt(e,t){return this.getPoint(e,t)}getTangent(e,t=new Ae){return t.subVectors(this.v2,this.v1).normalize()}getTangentAt(e,t){return this.getTangent(e,t)}copy(e){return super.copy(e),this.v1.copy(e.v1),this.v2.copy(e.v2),this}toJSON(){let e=super.toJSON();return e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this}},Ws=class extends kt{constructor(e=new T,t=new T){super(),this.isLineCurve3=!0,this.type="LineCurve3",this.v1=e,this.v2=t}getPoint(e,t=new T){let i=t;return e===1?i.copy(this.v2):(i.copy(this.v2).sub(this.v1),i.multiplyScalar(e).add(this.v1)),i}getPointAt(e,t){return this.getPoint(e,t)}getTangent(e,t=new T){return t.subVectors(this.v2,this.v1).normalize()}getTangentAt(e,t){return this.getTangent(e,t)}copy(e){return super.copy(e),this.v1.copy(e.v1),this.v2.copy(e.v2),this}toJSON(){let e=super.toJSON();return e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this}},Sa=class extends kt{constructor(e=new Ae,t=new Ae,i=new Ae){super(),this.isQuadraticBezierCurve=!0,this.type="QuadraticBezierCurve",this.v0=e,this.v1=t,this.v2=i}getPoint(e,t=new Ae){let i=t,a=this.v0,s=this.v1,r=this.v2;return i.set(ra(e,a.x,s.x,r.x),ra(e,a.y,s.y,r.y)),i}copy(e){return super.copy(e),this.v0.copy(e.v0),this.v1.copy(e.v1),this.v2.copy(e.v2),this}toJSON(){let e=super.toJSON();return e.v0=this.v0.toArray(),e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v0.fromArray(e.v0),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this}},Ks=class extends kt{constructor(e=new T,t=new T,i=new T){super(),this.isQuadraticBezierCurve3=!0,this.type="QuadraticBezierCurve3",this.v0=e,this.v1=t,this.v2=i}getPoint(e,t=new T){let i=t,a=this.v0,s=this.v1,r=this.v2;return i.set(ra(e,a.x,s.x,r.x),ra(e,a.y,s.y,r.y),ra(e,a.z,s.z,r.z)),i}copy(e){return super.copy(e),this.v0.copy(e.v0),this.v1.copy(e.v1),this.v2.copy(e.v2),this}toJSON(){let e=super.toJSON();return e.v0=this.v0.toArray(),e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v0.fromArray(e.v0),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this}},va=class extends kt{constructor(e=[]){super(),this.isSplineCurve=!0,this.type="SplineCurve",this.points=e}getPoint(e,t=new Ae){let i=t,a=this.points,s=(a.length-1)*e,r=Math.floor(s),A=s-r,o=a[r===0?r:r-1],c=a[r],h=a[r>a.length-2?a.length-1:r+1],l=a[r>a.length-3?a.length-1:r+2];return i.set($c(A,o.x,c.x,h.x,l.x),$c(A,o.y,c.y,h.y,l.y)),i}copy(e){super.copy(e),this.points=[];for(let t=0,i=e.points.length;t<i;t++){let a=e.points[t];this.points.push(a.clone())}return this}toJSON(){let e=super.toJSON();e.points=[];for(let t=0,i=this.points.length;t<i;t++){let a=this.points[t];e.points.push(a.toArray())}return e}fromJSON(e){super.fromJSON(e),this.points=[];for(let t=0,i=e.points.length;t<i;t++){let a=e.points[t];this.points.push(new Ae().fromArray(a))}return this}},io=Object.freeze({__proto__:null,ArcCurve:Vs,CatmullRomCurve3:qs,CubicBezierCurve:xa,CubicBezierCurve3:js,EllipseCurve:Nn,LineCurve:Ma,LineCurve3:Ws,QuadraticBezierCurve:Sa,QuadraticBezierCurve3:Ks,SplineCurve:va}),Js=class extends kt{constructor(){super(),this.type="CurvePath",this.curves=[],this.autoClose=!1}add(e){this.curves.push(e)}closePath(){let e=this.curves[0].getPoint(0),t=this.curves[this.curves.length-1].getPoint(1);if(!e.equals(t)){let i=e.isVector2===!0?"LineCurve":"LineCurve3";this.curves.push(new io[i](t,e))}return this}getPoint(e,t){let i=e*this.getLength(),a=this.getCurveLengths(),s=0;for(;s<a.length;){if(a[s]>=i){let r=a[s]-i,A=this.curves[s],o=A.getLength(),c=o===0?0:1-r/o;return A.getPointAt(c,t)}s++}return null}getLength(){let e=this.getCurveLengths();return e[e.length-1]}updateArcLengths(){this.needsUpdate=!0,this.cacheLengths=null,this.getCurveLengths()}getCurveLengths(){if(this.cacheLengths&&this.cacheLengths.length===this.curves.length)return this.cacheLengths;let e=[],t=0;for(let i=0,a=this.curves.length;i<a;i++)t+=this.curves[i].getLength(),e.push(t);return this.cacheLengths=e,e}getSpacedPoints(e=40){let t=[];for(let i=0;i<=e;i++)t.push(this.getPoint(i/e));return this.autoClose&&t.push(t[0]),t}getPoints(e=12){let t=[],i;for(let a=0,s=this.curves;a<s.length;a++){let r=s[a],A=r.isEllipseCurve?e*2:r.isLineCurve||r.isLineCurve3?1:r.isSplineCurve?e*r.points.length:e,o=r.getPoints(A);for(let c=0;c<o.length;c++){let h=o[c];i&&i.equals(h)||(t.push(h),i=h)}}return this.autoClose&&t.length>1&&!t[t.length-1].equals(t[0])&&t.push(t[0]),t}copy(e){super.copy(e),this.curves=[];for(let t=0,i=e.curves.length;t<i;t++){let a=e.curves[t];this.curves.push(a.clone())}return this.autoClose=e.autoClose,this}toJSON(){let e=super.toJSON();e.autoClose=this.autoClose,e.curves=[];for(let t=0,i=this.curves.length;t<i;t++){let a=this.curves[t];e.curves.push(a.toJSON())}return e}fromJSON(e){super.fromJSON(e),this.autoClose=e.autoClose,this.curves=[];for(let t=0,i=e.curves.length;t<i;t++){let a=e.curves[t];this.curves.push(new io[a.type]().fromJSON(a))}return this}},wa=class extends Js{constructor(e){super(),this.type="Path",this.currentPoint=new Ae,e&&this.setFromPoints(e)}setFromPoints(e){this.moveTo(e[0].x,e[0].y);for(let t=1,i=e.length;t<i;t++)this.lineTo(e[t].x,e[t].y);return this}moveTo(e,t){return this.currentPoint.set(e,t),this}lineTo(e,t){let i=new Ma(this.currentPoint.clone(),new Ae(e,t));return this.curves.push(i),this.currentPoint.set(e,t),this}quadraticCurveTo(e,t,i,a){let s=new Sa(this.currentPoint.clone(),new Ae(e,t),new Ae(i,a));return this.curves.push(s),this.currentPoint.set(i,a),this}bezierCurveTo(e,t,i,a,s,r){let A=new xa(this.currentPoint.clone(),new Ae(e,t),new Ae(i,a),new Ae(s,r));return this.curves.push(A),this.currentPoint.set(s,r),this}splineThru(e){let t=[this.currentPoint.clone()].concat(e),i=new va(t);return this.curves.push(i),this.currentPoint.copy(e[e.length-1]),this}arc(e,t,i,a,s,r){let A=this.currentPoint.x,o=this.currentPoint.y;return this.absarc(e+A,t+o,i,a,s,r),this}absarc(e,t,i,a,s,r){return this.absellipse(e,t,i,i,a,s,r),this}ellipse(e,t,i,a,s,r,A,o){let c=this.currentPoint.x,h=this.currentPoint.y;return this.absellipse(e+c,t+h,i,a,s,r,A,o),this}absellipse(e,t,i,a,s,r,A,o){let c=new Nn(e,t,i,a,s,r,A,o);if(this.curves.length>0){let l=c.getPoint(0);l.equals(this.currentPoint)||this.lineTo(l.x,l.y)}this.curves.push(c);let h=c.getPoint(1);return this.currentPoint.copy(h),this}copy(e){return super.copy(e),this.currentPoint.copy(e.currentPoint),this}toJSON(){let e=super.toJSON();return e.currentPoint=this.currentPoint.toArray(),e}fromJSON(e){return super.fromJSON(e),this.currentPoint.fromArray(e.currentPoint),this}},_a=class extends wa{constructor(e){super(e),this.uuid=ri(),this.type="Shape",this.holes=[]}getPointsHoles(e){let t=[];for(let i=0,a=this.holes.length;i<a;i++)t[i]=this.holes[i].getPoints(e);return t}extractPoints(e){return{shape:this.getPoints(e),holes:this.getPointsHoles(e)}}copy(e){super.copy(e),this.holes=[];for(let t=0,i=e.holes.length;t<i;t++){let a=e.holes[t];this.holes.push(a.clone())}return this}toJSON(){let e=super.toJSON();e.uuid=this.uuid,e.holes=[];for(let t=0,i=this.holes.length;t<i;t++){let a=this.holes[t];e.holes.push(a.toJSON())}return e}fromJSON(e){super.fromJSON(e),this.uuid=e.uuid,this.holes=[];for(let t=0,i=e.holes.length;t<i;t++){let a=e.holes[t];this.holes.push(new wa().fromJSON(a))}return this}};function Kd(n,e,t=2){let i=e&&e.length,a=i?e[0]*t:n.length,s=$h(n,0,a,t,!0),r=[];if(!s||s.next===s.prev)return r;let A,o,c;if(i&&(s=$d(n,e,s,t)),n.length>80*t){A=1/0,o=1/0;let h=-1/0,l=-1/0;for(let m=t;m<a;m+=t){let f=n[m],u=n[m+1];f<A&&(A=f),u<o&&(o=u),f>h&&(h=f),u>l&&(l=u)}c=Math.max(h-A,l-o),c=c!==0?32767/c:0}return Da(s,r,t,A,o,c,0),r}function $h(n,e,t,i,a){let s;if(a===lf(n,e,t,i)>0)for(let r=e;r<t;r+=i)s=eh(r/i|0,n[r],n[r+1],s);else for(let r=t-i;r>=e;r-=i)s=eh(r/i|0,n[r],n[r+1],s);return s&&Pn(s,s.next)&&(Ta(s),s=s.next),s}function Xi(n,e){if(!n)return n;e||(e=n);let t=n,i;do if(i=!1,!t.steiner&&(Pn(t,t.next)||ht(t.prev,t,t.next)===0)){if(Ta(t),t=e=t.prev,t===t.next)break;i=!0}else t=t.next;while(i||t!==e);return e}function Da(n,e,t,i,a,s,r){if(!n)return;!r&&s&&sf(n,i,a,s);let A=n;for(;n.prev!==n.next;){let o=n.prev,c=n.next;if(s?Yd(n,i,a,s):Jd(n)){e.push(o.i,n.i,c.i),Ta(n),n=c.next,A=c.next;continue}if(n=c,n===A){r?r===1?(n=Xd(Xi(n),e),Da(n,e,t,i,a,s,2)):r===2&&Zd(n,e,t,i,a,s):Da(Xi(n),e,t,i,a,s,1);break}}}function Jd(n){let e=n.prev,t=n,i=n.next;if(ht(e,t,i)>=0)return!1;let a=e.x,s=t.x,r=i.x,A=e.y,o=t.y,c=i.y,h=Math.min(a,s,r),l=Math.min(A,o,c),m=Math.max(a,s,r),f=Math.max(A,o,c),u=i.next;for(;u!==e;){if(u.x>=h&&u.x<=m&&u.y>=l&&u.y<=f&&na(a,A,s,o,r,c,u.x,u.y)&&ht(u.prev,u,u.next)>=0)return!1;u=u.next}return!0}function Yd(n,e,t,i){let a=n.prev,s=n,r=n.next;if(ht(a,s,r)>=0)return!1;let A=a.x,o=s.x,c=r.x,h=a.y,l=s.y,m=r.y,f=Math.min(A,o,c),u=Math.min(h,l,m),p=Math.max(A,o,c),g=Math.max(h,l,m),d=no(f,u,e,t,i),b=no(p,g,e,t,i),E=n.prevZ,I=n.nextZ;for(;E&&E.z>=d&&I&&I.z<=b;){if(E.x>=f&&E.x<=p&&E.y>=u&&E.y<=g&&E!==a&&E!==r&&na(A,h,o,l,c,m,E.x,E.y)&&ht(E.prev,E,E.next)>=0||(E=E.prevZ,I.x>=f&&I.x<=p&&I.y>=u&&I.y<=g&&I!==a&&I!==r&&na(A,h,o,l,c,m,I.x,I.y)&&ht(I.prev,I,I.next)>=0))return!1;I=I.nextZ}for(;E&&E.z>=d;){if(E.x>=f&&E.x<=p&&E.y>=u&&E.y<=g&&E!==a&&E!==r&&na(A,h,o,l,c,m,E.x,E.y)&&ht(E.prev,E,E.next)>=0)return!1;E=E.prevZ}for(;I&&I.z<=b;){if(I.x>=f&&I.x<=p&&I.y>=u&&I.y<=g&&I!==a&&I!==r&&na(A,h,o,l,c,m,I.x,I.y)&&ht(I.prev,I,I.next)>=0)return!1;I=I.nextZ}return!0}function Xd(n,e){let t=n;do{let i=t.prev,a=t.next.next;!Pn(i,a)&&tl(i,t,t.next,a)&&Qa(i,a)&&Qa(a,i)&&(e.push(i.i,t.i,a.i),Ta(t),Ta(t.next),t=n=a),t=t.next}while(t!==n);return Xi(t)}function Zd(n,e,t,i,a,s){let r=n;do{let A=r.next.next;for(;A!==r.prev;){if(r.i!==A.i&&of(r,A)){let o=il(r,A);r=Xi(r,r.next),o=Xi(o,o.next),Da(r,e,t,i,a,s,0),Da(o,e,t,i,a,s,0);return}A=A.next}r=r.next}while(r!==n)}function $d(n,e,t,i){let a=[];for(let s=0,r=e.length;s<r;s++){let A=e[s]*i,o=s<r-1?e[s+1]*i:n.length,c=$h(n,A,o,i,!1);c===c.next&&(c.steiner=!0),a.push(Af(c))}a.sort(ef);for(let s=0;s<a.length;s++)t=tf(a[s],t);return t}function ef(n,e){let t=n.x-e.x;if(t===0&&(t=n.y-e.y,t===0)){let i=(n.next.y-n.y)/(n.next.x-n.x),a=(e.next.y-e.y)/(e.next.x-e.x);t=i-a}return t}function tf(n,e){let t=nf(n,e);if(!t)return e;let i=il(t,n);return Xi(i,i.next),Xi(t,t.next)}function nf(n,e){let t=e,i=n.x,a=n.y,s=-1/0,r;if(Pn(n,t))return t;do{if(Pn(n,t.next))return t.next;if(a<=t.y&&a>=t.next.y&&t.next.y!==t.y){let l=t.x+(a-t.y)*(t.next.x-t.x)/(t.next.y-t.y);if(l<=i&&l>s&&(s=l,r=t.x<t.next.x?t:t.next,l===i))return r}t=t.next}while(t!==e);if(!r)return null;let A=r,o=r.x,c=r.y,h=1/0;t=r;do{if(i>=t.x&&t.x>=o&&i!==t.x&&el(a<c?i:s,a,o,c,a<c?s:i,a,t.x,t.y)){let l=Math.abs(a-t.y)/(i-t.x);Qa(t,n)&&(l<h||l===h&&(t.x>r.x||t.x===r.x&&af(r,t)))&&(r=t,h=l)}t=t.next}while(t!==A);return r}function af(n,e){return ht(n.prev,n,e.prev)<0&&ht(e.next,n,n.next)<0}function sf(n,e,t,i){let a=n;do a.z===0&&(a.z=no(a.x,a.y,e,t,i)),a.prevZ=a.prev,a.nextZ=a.next,a=a.next;while(a!==n);a.prevZ.nextZ=null,a.prevZ=null,rf(a)}function rf(n){let e,t=1;do{let i=n,a;n=null;let s=null;for(e=0;i;){e++;let r=i,A=0;for(let c=0;c<t&&(A++,r=r.nextZ,!!r);c++);let o=t;for(;A>0||o>0&&r;)A!==0&&(o===0||!r||i.z<=r.z)?(a=i,i=i.nextZ,A--):(a=r,r=r.nextZ,o--),s?s.nextZ=a:n=a,a.prevZ=s,s=a;i=r}s.nextZ=null,t*=2}while(e>1);return n}function no(n,e,t,i,a){return n=(n-t)*a|0,e=(e-i)*a|0,n=(n|n<<8)&16711935,n=(n|n<<4)&252645135,n=(n|n<<2)&858993459,n=(n|n<<1)&1431655765,e=(e|e<<8)&16711935,e=(e|e<<4)&252645135,e=(e|e<<2)&858993459,e=(e|e<<1)&1431655765,n|e<<1}function Af(n){let e=n,t=n;do(e.x<t.x||e.x===t.x&&e.y<t.y)&&(t=e),e=e.next;while(e!==n);return t}function el(n,e,t,i,a,s,r,A){return(a-r)*(e-A)>=(n-r)*(s-A)&&(n-r)*(i-A)>=(t-r)*(e-A)&&(t-r)*(s-A)>=(a-r)*(i-A)}function na(n,e,t,i,a,s,r,A){return!(n===r&&e===A)&&el(n,e,t,i,a,s,r,A)}function of(n,e){return n.next.i!==e.i&&n.prev.i!==e.i&&!cf(n,e)&&(Qa(n,e)&&Qa(e,n)&&hf(n,e)&&(ht(n.prev,n,e.prev)||ht(n,e.prev,e))||Pn(n,e)&&ht(n.prev,n,n.next)>0&&ht(e.prev,e,e.next)>0)}function ht(n,e,t){return(e.y-n.y)*(t.x-e.x)-(e.x-n.x)*(t.y-e.y)}function Pn(n,e){return n.x===e.x&&n.y===e.y}function tl(n,e,t,i){let a=Cs(ht(n,e,t)),s=Cs(ht(n,e,i)),r=Cs(ht(t,i,n)),A=Cs(ht(t,i,e));return!!(a!==s&&r!==A||a===0&&Es(n,t,e)||s===0&&Es(n,i,e)||r===0&&Es(t,n,i)||A===0&&Es(t,e,i))}function Es(n,e,t){return e.x<=Math.max(n.x,t.x)&&e.x>=Math.min(n.x,t.x)&&e.y<=Math.max(n.y,t.y)&&e.y>=Math.min(n.y,t.y)}function Cs(n){return n>0?1:n<0?-1:0}function cf(n,e){let t=n;do{if(t.i!==n.i&&t.next.i!==n.i&&t.i!==e.i&&t.next.i!==e.i&&tl(t,t.next,n,e))return!0;t=t.next}while(t!==n);return!1}function Qa(n,e){return ht(n.prev,n,n.next)<0?ht(n,e,n.next)>=0&&ht(n,n.prev,e)>=0:ht(n,e,n.prev)<0||ht(n,n.next,e)<0}function hf(n,e){let t=n,i=!1,a=(n.x+e.x)/2,s=(n.y+e.y)/2;do t.y>s!=t.next.y>s&&t.next.y!==t.y&&a<(t.next.x-t.x)*(s-t.y)/(t.next.y-t.y)+t.x&&(i=!i),t=t.next;while(t!==n);return i}function il(n,e){let t=ao(n.i,n.x,n.y),i=ao(e.i,e.x,e.y),a=n.next,s=e.prev;return n.next=e,e.prev=n,t.next=a,a.prev=t,i.next=t,t.prev=i,s.next=i,i.prev=s,i}function eh(n,e,t,i){let a=ao(n,e,t);return i?(a.next=i.next,a.prev=i,i.next.prev=a,i.next=a):(a.prev=a,a.next=a),a}function Ta(n){n.next.prev=n.prev,n.prev.next=n.next,n.prevZ&&(n.prevZ.nextZ=n.nextZ),n.nextZ&&(n.nextZ.prevZ=n.prevZ)}function ao(n,e,t){return{i:n,x:e,y:t,prev:null,next:null,z:0,prevZ:null,nextZ:null,steiner:!1}}function lf(n,e,t,i){let a=0;for(let s=e,r=t-i;s<t;s+=i)a+=(n[r]-n[s])*(n[s+1]+n[r+1]),r=s;return a}var so=class{static triangulate(e,t,i=2){return Kd(e,t,i)}},si=class n{static area(e){let t=e.length,i=0;for(let a=t-1,s=0;s<t;a=s++)i+=e[a].x*e[s].y-e[s].x*e[a].y;return i*.5}static isClockWise(e){return n.area(e)<0}static triangulateShape(e,t){let i=[],a=[],s=[];th(e),ih(i,e);let r=e.length;t.forEach(th);for(let o=0;o<t.length;o++)a.push(r),r+=t[o].length,ih(i,t[o]);let A=so.triangulate(i,a);for(let o=0;o<A.length;o+=3)s.push(A.slice(o,o+3));return s}};function th(n){let e=n.length;e>2&&n[e-1].equals(n[0])&&n.pop()}function ih(n,e){for(let t=0;t<e.length;t++)n.push(e[t].x),n.push(e[t].y)}var ro=class n extends ut{constructor(e=new _a([new Ae(.5,.5),new Ae(-.5,.5),new Ae(-.5,-.5),new Ae(.5,-.5)]),t={}){super(),this.type="ExtrudeGeometry",this.parameters={shapes:e,options:t},e=Array.isArray(e)?e:[e];let i=this,a=[],s=[];for(let A=0,o=e.length;A<o;A++){let c=e[A];r(c)}this.setAttribute("position",new Je(a,3)),this.setAttribute("uv",new Je(s,2)),this.computeVertexNormals();function r(A){let o=[],c=t.curveSegments!==void 0?t.curveSegments:12,h=t.steps!==void 0?t.steps:1,l=t.depth!==void 0?t.depth:1,m=t.bevelEnabled!==void 0?t.bevelEnabled:!0,f=t.bevelThickness!==void 0?t.bevelThickness:.2,u=t.bevelSize!==void 0?t.bevelSize:f-.1,p=t.bevelOffset!==void 0?t.bevelOffset:0,g=t.bevelSegments!==void 0?t.bevelSegments:3,d=t.extrudePath,b=t.UVGenerator!==void 0?t.UVGenerator:df,E,I=!1,C,x,v,_;d&&(E=d.getSpacedPoints(h),I=!0,m=!1,C=d.computeFrenetFrames(h,!1),x=new T,v=new T,_=new T),m||(g=0,f=0,u=0,p=0);let M=A.extractPoints(c),B=M.shape,D=M.holes;if(!si.isClockWise(B)){B=B.reverse();for(let ie=0,Z=D.length;ie<Z;ie++){let X=D[ie];si.isClockWise(X)&&(D[ie]=X.reverse())}}function P(ie){let X=10000000000000001e-36,Y=ie[0];for(let de=1;de<=ie.length;de++){let ne=de%ie.length,fe=ie[ne],Oe=fe.x-Y.x,Le=fe.y-Y.y,w=Oe*Oe+Le*Le,y=Math.max(Math.abs(fe.x),Math.abs(fe.y),Math.abs(Y.x),Math.abs(Y.y)),L=X*y*y;if(w<=L){ie.splice(ne,1),de--;continue}Y=fe}}P(B),D.forEach(P);let G=D.length,O=B;for(let ie=0;ie<G;ie++){let Z=D[ie];B=B.concat(Z)}function k(ie,Z,X){return Z||console.error("THREE.ExtrudeGeometry: vec does not exist"),ie.clone().addScaledVector(Z,X)}let K=B.length;function H(ie,Z,X){let Y,de,ne,fe=ie.x-Z.x,Oe=ie.y-Z.y,Le=X.x-ie.x,w=X.y-ie.y,y=fe*fe+Oe*Oe,L=fe*w-Oe*Le;if(Math.abs(L)>Number.EPSILON){let q=Math.sqrt(y),te=Math.sqrt(Le*Le+w*w),W=Z.x-Oe/q,De=Z.y+fe/q,he=X.x-w/te,ve=X.y+Le/te,we=((he-W)*w-(ve-De)*Le)/(fe*w-Oe*Le);Y=W+fe*we-ie.x,de=De+Oe*we-ie.y;let ae=Y*Y+de*de;if(ae<=2)return new Ae(Y,de);ne=Math.sqrt(ae/2)}else{let q=!1;fe>Number.EPSILON?Le>Number.EPSILON&&(q=!0):fe<-Number.EPSILON?Le<-Number.EPSILON&&(q=!0):Math.sign(Oe)===Math.sign(w)&&(q=!0),q?(Y=-Oe,de=fe,ne=Math.sqrt(y)):(Y=fe,de=Oe,ne=Math.sqrt(y/2))}return new Ae(Y/ne,de/ne)}let ee=[];for(let ie=0,Z=O.length,X=Z-1,Y=ie+1;ie<Z;ie++,X++,Y++)X===Z&&(X=0),Y===Z&&(Y=0),ee[ie]=H(O[ie],O[X],O[Y]);let oe=[],le,Ee=ee.concat();for(let ie=0,Z=G;ie<Z;ie++){let X=D[ie];le=[];for(let Y=0,de=X.length,ne=de-1,fe=Y+1;Y<de;Y++,ne++,fe++)ne===de&&(ne=0),fe===de&&(fe=0),le[Y]=H(X[Y],X[ne],X[fe]);oe.push(le),Ee=Ee.concat(le)}let Ue;if(g===0)Ue=si.triangulateShape(O,D);else{let ie=[],Z=[];for(let X=0;X<g;X++){let Y=X/g,de=f*Math.cos(Y*Math.PI/2),ne=u*Math.sin(Y*Math.PI/2)+p;for(let fe=0,Oe=O.length;fe<Oe;fe++){let Le=k(O[fe],ee[fe],ne);ye(Le.x,Le.y,-de),Y===0&&ie.push(Le)}for(let fe=0,Oe=G;fe<Oe;fe++){let Le=D[fe];le=oe[fe];let w=[];for(let y=0,L=Le.length;y<L;y++){let q=k(Le[y],le[y],ne);ye(q.x,q.y,-de),Y===0&&w.push(q)}Y===0&&Z.push(w)}}Ue=si.triangulateShape(ie,Z)}let Qe=Ue.length,Ce=u+p;for(let ie=0;ie<K;ie++){let Z=m?k(B[ie],Ee[ie],Ce):B[ie];I?(v.copy(C.normals[0]).multiplyScalar(Z.x),x.copy(C.binormals[0]).multiplyScalar(Z.y),_.copy(E[0]).add(v).add(x),ye(_.x,_.y,_.z)):ye(Z.x,Z.y,0)}for(let ie=1;ie<=h;ie++)for(let Z=0;Z<K;Z++){let X=m?k(B[Z],Ee[Z],Ce):B[Z];I?(v.copy(C.normals[ie]).multiplyScalar(X.x),x.copy(C.binormals[ie]).multiplyScalar(X.y),_.copy(E[ie]).add(v).add(x),ye(_.x,_.y,_.z)):ye(X.x,X.y,l/h*ie)}for(let ie=g-1;ie>=0;ie--){let Z=ie/g,X=f*Math.cos(Z*Math.PI/2),Y=u*Math.sin(Z*Math.PI/2)+p;for(let de=0,ne=O.length;de<ne;de++){let fe=k(O[de],ee[de],Y);ye(fe.x,fe.y,l+X)}for(let de=0,ne=D.length;de<ne;de++){let fe=D[de];le=oe[de];for(let Oe=0,Le=fe.length;Oe<Le;Oe++){let w=k(fe[Oe],le[Oe],Y);I?ye(w.x,w.y+E[h-1].y,E[h-1].x+X):ye(w.x,w.y,l+X)}}}j(),J();function j(){let ie=a.length/3;if(m){let Z=0,X=K*Z;for(let Y=0;Y<Qe;Y++){let de=Ue[Y];Be(de[2]+X,de[1]+X,de[0]+X)}Z=h+g*2,X=K*Z;for(let Y=0;Y<Qe;Y++){let de=Ue[Y];Be(de[0]+X,de[1]+X,de[2]+X)}}else{for(let Z=0;Z<Qe;Z++){let X=Ue[Z];Be(X[2],X[1],X[0])}for(let Z=0;Z<Qe;Z++){let X=Ue[Z];Be(X[0]+K*h,X[1]+K*h,X[2]+K*h)}}i.addGroup(ie,a.length/3-ie,0)}function J(){let ie=a.length/3,Z=0;ge(O,Z),Z+=O.length;for(let X=0,Y=D.length;X<Y;X++){let de=D[X];ge(de,Z),Z+=de.length}i.addGroup(ie,a.length/3-ie,1)}function ge(ie,Z){let X=ie.length;for(;--X>=0;){let Y=X,de=X-1;de<0&&(de=ie.length-1);for(let ne=0,fe=h+g*2;ne<fe;ne++){let Oe=K*ne,Le=K*(ne+1),w=Z+Y+Oe,y=Z+de+Oe,L=Z+de+Le,q=Z+Y+Le;Ve(w,y,L,q)}}}function ye(ie,Z,X){o.push(ie),o.push(Z),o.push(X)}function Be(ie,Z,X){at(ie),at(Z),at(X);let Y=a.length/3,de=b.generateTopUV(i,a,Y-3,Y-2,Y-1);Q(de[0]),Q(de[1]),Q(de[2])}function Ve(ie,Z,X,Y){at(ie),at(Z),at(Y),at(Z),at(X),at(Y);let de=a.length/3,ne=b.generateSideWallUV(i,a,de-6,de-3,de-2,de-1);Q(ne[0]),Q(ne[1]),Q(ne[3]),Q(ne[1]),Q(ne[2]),Q(ne[3])}function at(ie){a.push(o[ie*3+0]),a.push(o[ie*3+1]),a.push(o[ie*3+2])}function Q(ie){s.push(ie.x),s.push(ie.y)}}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}toJSON(){let e=super.toJSON(),t=this.parameters.shapes,i=this.parameters.options;return ff(t,i,e)}static fromJSON(e,t){let i=[];for(let s=0,r=e.shapes.length;s<r;s++){let A=t[e.shapes[s]];i.push(A)}let a=e.options.extrudePath;return a!==void 0&&(e.options.extrudePath=new io[a.type]().fromJSON(a)),new n(i,e.options)}},df={generateTopUV:function(n,e,t,i,a){let s=e[t*3],r=e[t*3+1],A=e[i*3],o=e[i*3+1],c=e[a*3],h=e[a*3+1];return[new Ae(s,r),new Ae(A,o),new Ae(c,h)]},generateSideWallUV:function(n,e,t,i,a,s){let r=e[t*3],A=e[t*3+1],o=e[t*3+2],c=e[i*3],h=e[i*3+1],l=e[i*3+2],m=e[a*3],f=e[a*3+1],u=e[a*3+2],p=e[s*3],g=e[s*3+1],d=e[s*3+2];return Math.abs(A-h)<Math.abs(r-c)?[new Ae(r,1-o),new Ae(c,1-l),new Ae(m,1-u),new Ae(p,1-d)]:[new Ae(A,1-o),new Ae(h,1-l),new Ae(f,1-u),new Ae(g,1-d)]}};function ff(n,e,t){if(t.shapes=[],Array.isArray(n))for(let i=0,a=n.length;i<a;i++){let s=n[i];t.shapes.push(s.uuid)}else t.shapes.push(n.uuid);return t.options=Object.assign({},e),e.extrudePath!==void 0&&(t.options.extrudePath=e.extrudePath.toJSON()),t}var Ao=class n extends Ba{constructor(e=1,t=0){let i=(1+Math.sqrt(5))/2,a=[-1,i,0,1,i,0,-1,-i,0,1,-i,0,0,-1,i,0,1,i,0,-1,-i,0,1,-i,i,0,-1,i,0,1,-i,0,-1,-i,0,1],s=[0,11,5,0,5,1,0,1,7,0,7,10,0,10,11,1,5,9,5,11,4,11,10,2,10,7,6,7,1,8,3,9,4,3,4,2,3,2,6,3,6,8,3,8,9,4,9,5,2,4,11,6,2,10,8,6,7,9,8,1];super(a,s,e,t),this.type="IcosahedronGeometry",this.parameters={radius:e,detail:t}}static fromJSON(e){return new n(e.radius,e.detail)}};var oo=class n extends Ba{constructor(e=1,t=0){let i=[1,0,0,-1,0,0,0,1,0,0,-1,0,0,0,1,0,0,-1],a=[0,2,4,0,4,3,0,3,5,0,5,2,1,2,5,1,5,3,1,3,4,1,4,2];super(i,a,e,t),this.type="OctahedronGeometry",this.parameters={radius:e,detail:t}}static fromJSON(e){return new n(e.radius,e.detail)}},Ra=class n extends ut{constructor(e=1,t=1,i=1,a=1){super(),this.type="PlaneGeometry",this.parameters={width:e,height:t,widthSegments:i,heightSegments:a};let s=e/2,r=t/2,A=Math.floor(i),o=Math.floor(a),c=A+1,h=o+1,l=e/A,m=t/o,f=[],u=[],p=[],g=[];for(let d=0;d<h;d++){let b=d*m-r;for(let E=0;E<c;E++){let I=E*l-s;u.push(I,-b,0),p.push(0,0,1),g.push(E/A),g.push(1-d/o)}}for(let d=0;d<o;d++)for(let b=0;b<A;b++){let E=b+c*d,I=b+c*(d+1),C=b+1+c*(d+1),x=b+1+c*d;f.push(E,I,x),f.push(I,C,x)}this.setIndex(f),this.setAttribute("position",new Je(u,3)),this.setAttribute("normal",new Je(p,3)),this.setAttribute("uv",new Je(g,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new n(e.width,e.height,e.widthSegments,e.heightSegments)}},co=class n extends ut{constructor(e=.5,t=1,i=32,a=1,s=0,r=Math.PI*2){super(),this.type="RingGeometry",this.parameters={innerRadius:e,outerRadius:t,thetaSegments:i,phiSegments:a,thetaStart:s,thetaLength:r},i=Math.max(3,i),a=Math.max(1,a);let A=[],o=[],c=[],h=[],l=e,m=(t-e)/a,f=new T,u=new Ae;for(let p=0;p<=a;p++){for(let g=0;g<=i;g++){let d=s+g/i*r;f.x=l*Math.cos(d),f.y=l*Math.sin(d),o.push(f.x,f.y,f.z),c.push(0,0,1),u.x=(f.x/t+1)/2,u.y=(f.y/t+1)/2,h.push(u.x,u.y)}l+=m}for(let p=0;p<a;p++){let g=p*(i+1);for(let d=0;d<i;d++){let b=d+g,E=b,I=b+i+1,C=b+i+2,x=b+1;A.push(E,I,x),A.push(I,C,x)}}this.setIndex(A),this.setAttribute("position",new Je(o,3)),this.setAttribute("normal",new Je(c,3)),this.setAttribute("uv",new Je(h,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new n(e.innerRadius,e.outerRadius,e.thetaSegments,e.phiSegments,e.thetaStart,e.thetaLength)}},ho=class n extends ut{constructor(e=new _a([new Ae(0,.5),new Ae(-.5,-.5),new Ae(.5,-.5)]),t=12){super(),this.type="ShapeGeometry",this.parameters={shapes:e,curveSegments:t};let i=[],a=[],s=[],r=[],A=0,o=0;if(Array.isArray(e)===!1)c(e);else for(let h=0;h<e.length;h++)c(e[h]),this.addGroup(A,o,h),A+=o,o=0;this.setIndex(i),this.setAttribute("position",new Je(a,3)),this.setAttribute("normal",new Je(s,3)),this.setAttribute("uv",new Je(r,2));function c(h){let l=a.length/3,m=h.extractPoints(t),f=m.shape,u=m.holes;si.isClockWise(f)===!1&&(f=f.reverse());for(let g=0,d=u.length;g<d;g++){let b=u[g];si.isClockWise(b)===!0&&(u[g]=b.reverse())}let p=si.triangulateShape(f,u);for(let g=0,d=u.length;g<d;g++){let b=u[g];f=f.concat(b)}for(let g=0,d=f.length;g<d;g++){let b=f[g];a.push(b.x,b.y,0),s.push(0,0,1),r.push(b.x,b.y)}for(let g=0,d=p.length;g<d;g++){let b=p[g],E=b[0]+l,I=b[1]+l,C=b[2]+l;i.push(E,I,C),o+=3}}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}toJSON(){let e=super.toJSON(),t=this.parameters.shapes;return uf(t,e)}static fromJSON(e,t){let i=[];for(let a=0,s=e.shapes.length;a<s;a++){let r=t[e.shapes[a]];i.push(r)}return new n(i,e.curveSegments)}};function uf(n,e){if(e.shapes=[],Array.isArray(n))for(let t=0,i=n.length;t<i;t++){let a=n[t];e.shapes.push(a.uuid)}else e.shapes.push(n.uuid);return e}var lo=class n extends ut{constructor(e=1,t=32,i=16,a=0,s=Math.PI*2,r=0,A=Math.PI){super(),this.type="SphereGeometry",this.parameters={radius:e,widthSegments:t,heightSegments:i,phiStart:a,phiLength:s,thetaStart:r,thetaLength:A},t=Math.max(3,Math.floor(t)),i=Math.max(2,Math.floor(i));let o=Math.min(r+A,Math.PI),c=0,h=[],l=new T,m=new T,f=[],u=[],p=[],g=[];for(let d=0;d<=i;d++){let b=[],E=d/i,I=0;d===0&&r===0?I=.5/t:d===i&&o===Math.PI&&(I=-.5/t);for(let C=0;C<=t;C++){let x=C/t;l.x=-e*Math.cos(a+x*s)*Math.sin(r+E*A),l.y=e*Math.cos(r+E*A),l.z=e*Math.sin(a+x*s)*Math.sin(r+E*A),u.push(l.x,l.y,l.z),m.copy(l).normalize(),p.push(m.x,m.y,m.z),g.push(x+I,1-E),b.push(c++)}h.push(b)}for(let d=0;d<i;d++)for(let b=0;b<t;b++){let E=h[d][b+1],I=h[d][b],C=h[d+1][b],x=h[d+1][b+1];(d!==0||r>0)&&f.push(E,I,x),(d!==i-1||o<Math.PI)&&f.push(I,C,x)}this.setIndex(f),this.setAttribute("position",new Je(u,3)),this.setAttribute("normal",new Je(p,3)),this.setAttribute("uv",new Je(g,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new n(e.radius,e.widthSegments,e.heightSegments,e.phiStart,e.phiLength,e.thetaStart,e.thetaLength)}};var fo=class n extends ut{constructor(e=1,t=.4,i=12,a=48,s=Math.PI*2){super(),this.type="TorusGeometry",this.parameters={radius:e,tube:t,radialSegments:i,tubularSegments:a,arc:s},i=Math.floor(i),a=Math.floor(a);let r=[],A=[],o=[],c=[],h=new T,l=new T,m=new T;for(let f=0;f<=i;f++)for(let u=0;u<=a;u++){let p=u/a*s,g=f/i*Math.PI*2;l.x=(e+t*Math.cos(g))*Math.cos(p),l.y=(e+t*Math.cos(g))*Math.sin(p),l.z=t*Math.sin(g),A.push(l.x,l.y,l.z),h.x=e*Math.cos(p),h.y=e*Math.sin(p),m.subVectors(l,h).normalize(),o.push(m.x,m.y,m.z),c.push(u/a),c.push(f/i)}for(let f=1;f<=i;f++)for(let u=1;u<=a;u++){let p=(a+1)*f+u-1,g=(a+1)*(f-1)+u-1,d=(a+1)*(f-1)+u,b=(a+1)*f+u;r.push(p,g,b),r.push(g,d,b)}this.setIndex(r),this.setAttribute("position",new Je(A,3)),this.setAttribute("normal",new Je(o,3)),this.setAttribute("uv",new Je(c,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new n(e.radius,e.tube,e.radialSegments,e.tubularSegments,e.arc)}};var uo=class extends Vt{constructor(e){super(),this.isMeshStandardMaterial=!0,this.type="MeshStandardMaterial",this.defines={STANDARD:""},this.color=new He(16777215),this.roughness=1,this.metalness=0,this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new He(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=eA,this.normalScale=new Ae(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.roughnessMap=null,this.metalnessMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new zt,this.envMapIntensity=1,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.flatShading=!1,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.defines={STANDARD:""},this.color.copy(e.color),this.roughness=e.roughness,this.metalness=e.metalness,this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.emissive.copy(e.emissive),this.emissiveMap=e.emissiveMap,this.emissiveIntensity=e.emissiveIntensity,this.bumpMap=e.bumpMap,this.bumpScale=e.bumpScale,this.normalMap=e.normalMap,this.normalMapType=e.normalMapType,this.normalScale.copy(e.normalScale),this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.roughnessMap=e.roughnessMap,this.metalnessMap=e.metalnessMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.envMapIntensity=e.envMapIntensity,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.flatShading=e.flatShading,this.fog=e.fog,this}};var go=class extends Vt{constructor(e){super(),this.isMeshLambertMaterial=!0,this.type="MeshLambertMaterial",this.color=new He(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new He(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=eA,this.normalScale=new Ae(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new zt,this.combine=gr,this.reflectivity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.flatShading=!1,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.emissive.copy(e.emissive),this.emissiveMap=e.emissiveMap,this.emissiveIntensity=e.emissiveIntensity,this.bumpMap=e.bumpMap,this.bumpScale=e.bumpScale,this.normalMap=e.normalMap,this.normalMapType=e.normalMapType,this.normalScale.copy(e.normalScale),this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.specularMap=e.specularMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.combine=e.combine,this.reflectivity=e.reflectivity,this.refractionRatio=e.refractionRatio,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.flatShading=e.flatShading,this.fog=e.fog,this}},Ys=class extends Vt{constructor(e){super(),this.isMeshDepthMaterial=!0,this.type="MeshDepthMaterial",this.depthPacking=kh,this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.wireframe=!1,this.wireframeLinewidth=1,this.setValues(e)}copy(e){return super.copy(e),this.depthPacking=e.depthPacking,this.map=e.map,this.alphaMap=e.alphaMap,this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this}},Xs=class extends Vt{constructor(e){super(),this.isMeshDistanceMaterial=!0,this.type="MeshDistanceMaterial",this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.setValues(e)}copy(e){return super.copy(e),this.map=e.map,this.alphaMap=e.alphaMap,this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this}};function ys(n,e){return!n||n.constructor===e?n:typeof e.BYTES_PER_ELEMENT=="number"?new e(n):Array.prototype.slice.call(n)}function gf(n){return ArrayBuffer.isView(n)&&!(n instanceof DataView)}var Zi=class{constructor(e,t,i,a){this.parameterPositions=e,this._cachedIndex=0,this.resultBuffer=a!==void 0?a:new t.constructor(i),this.sampleValues=t,this.valueSize=i,this.settings=null,this.DefaultSettings_={}}evaluate(e){let t=this.parameterPositions,i=this._cachedIndex,a=t[i],s=t[i-1];i:{e:{let r;t:{n:if(!(e<a)){for(let A=i+2;;){if(a===void 0){if(e<s)break n;return i=t.length,this._cachedIndex=i,this.copySampleValue_(i-1)}if(i===A)break;if(s=a,a=t[++i],e<a)break e}r=t.length;break t}if(!(e>=s)){let A=t[1];e<A&&(i=2,s=A);for(let o=i-2;;){if(s===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(i===o)break;if(a=s,s=t[--i-1],e>=s)break e}r=i,i=0;break t}break i}for(;i<r;){let A=i+r>>>1;e<t[A]?r=A:i=A+1}if(a=t[i],s=t[i-1],s===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(a===void 0)return i=t.length,this._cachedIndex=i,this.copySampleValue_(i-1)}this._cachedIndex=i,this.intervalChanged_(i,s,a)}return this.interpolate_(i,s,e,a)}getSettings_(){return this.settings||this.DefaultSettings_}copySampleValue_(e){let t=this.resultBuffer,i=this.sampleValues,a=this.valueSize,s=e*a;for(let r=0;r!==a;++r)t[r]=i[s+r];return t}interpolate_(){throw new Error("call to abstract method")}intervalChanged_(){}},Zs=class extends Zi{constructor(e,t,i,a){super(e,t,i,a),this._weightPrev=-0,this._offsetPrev=-0,this._weightNext=-0,this._offsetNext=-0,this.DefaultSettings_={endingStart:HA,endingEnd:HA}}intervalChanged_(e,t,i){let a=this.parameterPositions,s=e-2,r=e+1,A=a[s],o=a[r];if(A===void 0)switch(this.getSettings_().endingStart){case zA:s=e,A=2*t-i;break;case VA:s=a.length-2,A=t+a[s]-a[s+1];break;default:s=e,A=i}if(o===void 0)switch(this.getSettings_().endingEnd){case zA:r=e,o=2*i-t;break;case VA:r=1,o=i+a[1]-a[0];break;default:r=e-1,o=t}let c=(i-t)*.5,h=this.valueSize;this._weightPrev=c/(t-A),this._weightNext=c/(o-i),this._offsetPrev=s*h,this._offsetNext=r*h}interpolate_(e,t,i,a){let s=this.resultBuffer,r=this.sampleValues,A=this.valueSize,o=e*A,c=o-A,h=this._offsetPrev,l=this._offsetNext,m=this._weightPrev,f=this._weightNext,u=(i-t)/(a-t),p=u*u,g=p*u,d=-m*g+2*m*p-m*u,b=(1+m)*g+(-1.5-2*m)*p+(-.5+m)*u+1,E=(-1-f)*g+(1.5+f)*p+.5*u,I=f*g-f*p;for(let C=0;C!==A;++C)s[C]=d*r[h+C]+b*r[c+C]+E*r[o+C]+I*r[l+C];return s}},$s=class extends Zi{constructor(e,t,i,a){super(e,t,i,a)}interpolate_(e,t,i,a){let s=this.resultBuffer,r=this.sampleValues,A=this.valueSize,o=e*A,c=o-A,h=(i-t)/(a-t),l=1-h;for(let m=0;m!==A;++m)s[m]=r[c+m]*l+r[o+m]*h;return s}},er=class extends Zi{constructor(e,t,i,a){super(e,t,i,a)}interpolate_(e){return this.copySampleValue_(e-1)}},Lt=class{constructor(e,t,i,a){if(e===void 0)throw new Error("THREE.KeyframeTrack: track name is undefined");if(t===void 0||t.length===0)throw new Error("THREE.KeyframeTrack: no keyframes in track named "+e);this.name=e,this.times=ys(t,this.TimeBufferType),this.values=ys(i,this.ValueBufferType),this.setInterpolation(a||this.DefaultInterpolation)}static toJSON(e){let t=e.constructor,i;if(t.toJSON!==this.toJSON)i=t.toJSON(e);else{i={name:e.name,times:ys(e.times,Array),values:ys(e.values,Array)};let a=e.getInterpolation();a!==e.DefaultInterpolation&&(i.interpolation=a)}return i.type=e.ValueTypeName,i}InterpolantFactoryMethodDiscrete(e){return new er(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodLinear(e){return new $s(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodSmooth(e){return new Zs(this.times,this.values,this.getValueSize(),e)}setInterpolation(e){let t;switch(e){case oa:t=this.InterpolantFactoryMethodDiscrete;break;case ws:t=this.InterpolantFactoryMethodLinear;break;case Bs:t=this.InterpolantFactoryMethodSmooth;break}if(t===void 0){let i="unsupported interpolation for "+this.ValueTypeName+" keyframe track named "+this.name;if(this.createInterpolant===void 0)if(e!==this.DefaultInterpolation)this.setInterpolation(this.DefaultInterpolation);else throw new Error(i);return console.warn("THREE.KeyframeTrack:",i),this}return this.createInterpolant=t,this}getInterpolation(){switch(this.createInterpolant){case this.InterpolantFactoryMethodDiscrete:return oa;case this.InterpolantFactoryMethodLinear:return ws;case this.InterpolantFactoryMethodSmooth:return Bs}}getValueSize(){return this.values.length/this.times.length}shift(e){if(e!==0){let t=this.times;for(let i=0,a=t.length;i!==a;++i)t[i]+=e}return this}scale(e){if(e!==1){let t=this.times;for(let i=0,a=t.length;i!==a;++i)t[i]*=e}return this}trim(e,t){let i=this.times,a=i.length,s=0,r=a-1;for(;s!==a&&i[s]<e;)++s;for(;r!==-1&&i[r]>t;)--r;if(++r,s!==0||r!==a){s>=r&&(r=Math.max(r,1),s=r-1);let A=this.getValueSize();this.times=i.slice(s,r),this.values=this.values.slice(s*A,r*A)}return this}validate(){let e=!0,t=this.getValueSize();t-Math.floor(t)!==0&&(console.error("THREE.KeyframeTrack: Invalid value size in track.",this),e=!1);let i=this.times,a=this.values,s=i.length;s===0&&(console.error("THREE.KeyframeTrack: Track is empty.",this),e=!1);let r=null;for(let A=0;A!==s;A++){let o=i[A];if(typeof o=="number"&&isNaN(o)){console.error("THREE.KeyframeTrack: Time is not a valid number.",this,A,o),e=!1;break}if(r!==null&&r>o){console.error("THREE.KeyframeTrack: Out of order keys.",this,A,o,r),e=!1;break}r=o}if(a!==void 0&&gf(a))for(let A=0,o=a.length;A!==o;++A){let c=a[A];if(isNaN(c)){console.error("THREE.KeyframeTrack: Value is not a valid number.",this,A,c),e=!1;break}}return e}optimize(){let e=this.times.slice(),t=this.values.slice(),i=this.getValueSize(),a=this.getInterpolation()===Bs,s=e.length-1,r=1;for(let A=1;A<s;++A){let o=!1,c=e[A],h=e[A+1];if(c!==h&&(A!==1||c!==e[0]))if(a)o=!0;else{let l=A*i,m=l-i,f=l+i;for(let u=0;u!==i;++u){let p=t[l+u];if(p!==t[m+u]||p!==t[f+u]){o=!0;break}}}if(o){if(A!==r){e[r]=e[A];let l=A*i,m=r*i;for(let f=0;f!==i;++f)t[m+f]=t[l+f]}++r}}if(s>0){e[r]=e[s];for(let A=s*i,o=r*i,c=0;c!==i;++c)t[o+c]=t[A+c];++r}return r!==e.length?(this.times=e.slice(0,r),this.values=t.slice(0,r*i)):(this.times=e,this.values=t),this}clone(){let e=this.times.slice(),t=this.values.slice(),i=this.constructor,a=new i(this.name,e,t);return a.createInterpolant=this.createInterpolant,a}};Lt.prototype.ValueTypeName="";Lt.prototype.TimeBufferType=Float32Array;Lt.prototype.ValueBufferType=Float32Array;Lt.prototype.DefaultInterpolation=ws;var Ui=class extends Lt{constructor(e,t,i){super(e,t,i)}};Ui.prototype.ValueTypeName="bool";Ui.prototype.ValueBufferType=Array;Ui.prototype.DefaultInterpolation=oa;Ui.prototype.InterpolantFactoryMethodLinear=void 0;Ui.prototype.InterpolantFactoryMethodSmooth=void 0;var tr=class extends Lt{constructor(e,t,i,a){super(e,t,i,a)}};tr.prototype.ValueTypeName="color";var ir=class extends Lt{constructor(e,t,i,a){super(e,t,i,a)}};ir.prototype.ValueTypeName="number";var nr=class extends Zi{constructor(e,t,i,a){super(e,t,i,a)}interpolate_(e,t,i,a){let s=this.resultBuffer,r=this.sampleValues,A=this.valueSize,o=(i-t)/(a-t),c=e*A;for(let h=c+A;c!==h;c+=4)Bi.slerpFlat(s,0,r,c-A,r,c,o);return s}},Fa=class extends Lt{constructor(e,t,i,a){super(e,t,i,a)}InterpolantFactoryMethodLinear(e){return new nr(this.times,this.values,this.getValueSize(),e)}};Fa.prototype.ValueTypeName="quaternion";Fa.prototype.InterpolantFactoryMethodSmooth=void 0;var Ni=class extends Lt{constructor(e,t,i){super(e,t,i)}};Ni.prototype.ValueTypeName="string";Ni.prototype.ValueBufferType=Array;Ni.prototype.DefaultInterpolation=oa;Ni.prototype.InterpolantFactoryMethodLinear=void 0;Ni.prototype.InterpolantFactoryMethodSmooth=void 0;var ar=class extends Lt{constructor(e,t,i,a){super(e,t,i,a)}};ar.prototype.ValueTypeName="vector";var sr=class{constructor(e,t,i){let a=this,s=!1,r=0,A=0,o,c=[];this.onStart=void 0,this.onLoad=e,this.onProgress=t,this.onError=i,this.abortController=new AbortController,this.itemStart=function(h){A++,s===!1&&a.onStart!==void 0&&a.onStart(h,r,A),s=!0},this.itemEnd=function(h){r++,a.onProgress!==void 0&&a.onProgress(h,r,A),r===A&&(s=!1,a.onLoad!==void 0&&a.onLoad())},this.itemError=function(h){a.onError!==void 0&&a.onError(h)},this.resolveURL=function(h){return o?o(h):h},this.setURLModifier=function(h){return o=h,this},this.addHandler=function(h,l){return c.push(h,l),this},this.removeHandler=function(h){let l=c.indexOf(h);return l!==-1&&c.splice(l,2),this},this.getHandler=function(h){for(let l=0,m=c.length;l<m;l+=2){let f=c[l],u=c[l+1];if(f.global&&(f.lastIndex=0),f.test(h))return u}return null},this.abort=function(){return this.abortController.abort(),this.abortController=new AbortController,this}}},nl=new sr,rr=class{constructor(e){this.manager=e!==void 0?e:nl,this.crossOrigin="anonymous",this.withCredentials=!1,this.path="",this.resourcePath="",this.requestHeader={}}load(){}loadAsync(e,t){let i=this;return new Promise(function(a,s){i.load(e,a,t,s)})}parse(){}setCrossOrigin(e){return this.crossOrigin=e,this}setWithCredentials(e){return this.withCredentials=e,this}setPath(e){return this.path=e,this}setResourcePath(e){return this.resourcePath=e,this}setRequestHeader(e){return this.requestHeader=e,this}abort(){return this}};rr.DEFAULT_MATERIAL_NAME="__DEFAULT";var Ua=class extends gt{constructor(e,t=1){super(),this.isLight=!0,this.type="Light",this.color=new He(e),this.intensity=t}dispose(){}copy(e,t){return super.copy(e,t),this.color.copy(e.color),this.intensity=e.intensity,this}toJSON(e){let t=super.toJSON(e);return t.object.color=this.color.getHex(),t.object.intensity=this.intensity,this.groundColor!==void 0&&(t.object.groundColor=this.groundColor.getHex()),this.distance!==void 0&&(t.object.distance=this.distance),this.angle!==void 0&&(t.object.angle=this.angle),this.decay!==void 0&&(t.object.decay=this.decay),this.penumbra!==void 0&&(t.object.penumbra=this.penumbra),this.shadow!==void 0&&(t.object.shadow=this.shadow.toJSON()),this.target!==void 0&&(t.object.target=this.target.uuid),t}},po=class extends Ua{constructor(e,t,i){super(e,i),this.isHemisphereLight=!0,this.type="HemisphereLight",this.position.copy(gt.DEFAULT_UP),this.updateMatrix(),this.groundColor=new He(t)}copy(e,t){return super.copy(e,t),this.groundColor.copy(e.groundColor),this}},GA=new Ke,nh=new T,ah=new T,mo=class{constructor(e){this.camera=e,this.intensity=1,this.bias=0,this.normalBias=0,this.radius=1,this.blurSamples=8,this.mapSize=new Ae(512,512),this.mapType=ei,this.map=null,this.mapPass=null,this.matrix=new Ke,this.autoUpdate=!0,this.needsUpdate=!1,this._frustum=new Un,this._frameExtents=new Ae(1,1),this._viewportCount=1,this._viewports=[new lt(0,0,1,1)]}getViewportCount(){return this._viewportCount}getFrustum(){return this._frustum}updateMatrices(e){let t=this.camera,i=this.matrix;nh.setFromMatrixPosition(e.matrixWorld),t.position.copy(nh),ah.setFromMatrixPosition(e.target.matrixWorld),t.lookAt(ah),t.updateMatrixWorld(),GA.multiplyMatrices(t.projectionMatrix,t.matrixWorldInverse),this._frustum.setFromProjectionMatrix(GA,t.coordinateSystem,t.reversedDepth),t.reversedDepth?i.set(.5,0,0,.5,0,.5,0,.5,0,0,1,0,0,0,0,1):i.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1),i.multiply(GA)}getViewport(e){return this._viewports[e]}getFrameExtents(){return this._frameExtents}dispose(){this.map&&this.map.dispose(),this.mapPass&&this.mapPass.dispose()}copy(e){return this.camera=e.camera.clone(),this.intensity=e.intensity,this.bias=e.bias,this.radius=e.radius,this.autoUpdate=e.autoUpdate,this.needsUpdate=e.needsUpdate,this.normalBias=e.normalBias,this.blurSamples=e.blurSamples,this.mapSize.copy(e.mapSize),this}clone(){return new this.constructor().copy(this)}toJSON(){let e={};return this.intensity!==1&&(e.intensity=this.intensity),this.bias!==0&&(e.bias=this.bias),this.normalBias!==0&&(e.normalBias=this.normalBias),this.radius!==1&&(e.radius=this.radius),(this.mapSize.x!==512||this.mapSize.y!==512)&&(e.mapSize=this.mapSize.toArray()),e.camera=this.camera.toJSON(!1).object,delete e.camera.matrix,e}};var Na=class extends pa{constructor(e=-1,t=1,i=1,a=-1,s=.1,r=2e3){super(),this.isOrthographicCamera=!0,this.type="OrthographicCamera",this.zoom=1,this.view=null,this.left=e,this.right=t,this.top=i,this.bottom=a,this.near=s,this.far=r,this.updateProjectionMatrix()}copy(e,t){return super.copy(e,t),this.left=e.left,this.right=e.right,this.top=e.top,this.bottom=e.bottom,this.near=e.near,this.far=e.far,this.zoom=e.zoom,this.view=e.view===null?null:Object.assign({},e.view),this}setViewOffset(e,t,i,a,s,r){this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=e,this.view.fullHeight=t,this.view.offsetX=i,this.view.offsetY=a,this.view.width=s,this.view.height=r,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let e=(this.right-this.left)/(2*this.zoom),t=(this.top-this.bottom)/(2*this.zoom),i=(this.right+this.left)/2,a=(this.top+this.bottom)/2,s=i-e,r=i+e,A=a+t,o=a-t;if(this.view!==null&&this.view.enabled){let c=(this.right-this.left)/this.view.fullWidth/this.zoom,h=(this.top-this.bottom)/this.view.fullHeight/this.zoom;s+=c*this.view.offsetX,r=s+c*this.view.width,A-=h*this.view.offsetY,o=A-h*this.view.height}this.projectionMatrix.makeOrthographic(s,r,A,o,this.near,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(e){let t=super.toJSON(e);return t.object.zoom=this.zoom,t.object.left=this.left,t.object.right=this.right,t.object.top=this.top,t.object.bottom=this.bottom,t.object.near=this.near,t.object.far=this.far,this.view!==null&&(t.object.view=Object.assign({},this.view)),t}},bo=class extends mo{constructor(){super(new Na(-5,5,5,-5,.5,500)),this.isDirectionalLightShadow=!0}},Io=class extends Ua{constructor(e,t){super(e,t),this.isDirectionalLight=!0,this.type="DirectionalLight",this.position.copy(gt.DEFAULT_UP),this.updateMatrix(),this.target=new gt,this.shadow=new bo}dispose(){this.shadow.dispose()}copy(e){return super.copy(e),this.target=e.target.clone(),this.shadow=e.shadow.clone(),this}};var Ar=class extends yt{constructor(e=[]){super(),this.isArrayCamera=!0,this.isMultiViewCamera=!1,this.cameras=e}};var qo="\\[\\]\\.:\\/",pf=new RegExp("["+qo+"]","g"),jo="[^"+qo+"]",mf="[^"+qo.replace("\\.","")+"]",bf=/((?:WC+[\/:])*)/.source.replace("WC",jo),If=/(WCOD+)?/.source.replace("WCOD",mf),Ef=/(?:\.(WC+)(?:\[(.+)\])?)?/.source.replace("WC",jo),Cf=/\.(WC+)(?:\[(.+)\])?/.source.replace("WC",jo),yf=new RegExp("^"+bf+If+Ef+Cf+"$"),Bf=["material","materials","bones","map"],Eo=class{constructor(e,t,i){let a=i||At.parseTrackName(t);this._targetGroup=e,this._bindings=e.subscribe_(t,a)}getValue(e,t){this.bind();let i=this._targetGroup.nCachedObjects_,a=this._bindings[i];a!==void 0&&a.getValue(e,t)}setValue(e,t){let i=this._bindings;for(let a=this._targetGroup.nCachedObjects_,s=i.length;a!==s;++a)i[a].setValue(e,t)}bind(){let e=this._bindings;for(let t=this._targetGroup.nCachedObjects_,i=e.length;t!==i;++t)e[t].bind()}unbind(){let e=this._bindings;for(let t=this._targetGroup.nCachedObjects_,i=e.length;t!==i;++t)e[t].unbind()}},At=class n{constructor(e,t,i){this.path=t,this.parsedPath=i||n.parseTrackName(t),this.node=n.findNode(e,this.parsedPath.nodeName),this.rootNode=e,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}static create(e,t,i){return e&&e.isAnimationObjectGroup?new n.Composite(e,t,i):new n(e,t,i)}static sanitizeNodeName(e){return e.replace(/\s/g,"_").replace(pf,"")}static parseTrackName(e){let t=yf.exec(e);if(t===null)throw new Error("PropertyBinding: Cannot parse trackName: "+e);let i={nodeName:t[2],objectName:t[3],objectIndex:t[4],propertyName:t[5],propertyIndex:t[6]},a=i.nodeName&&i.nodeName.lastIndexOf(".");if(a!==void 0&&a!==-1){let s=i.nodeName.substring(a+1);Bf.indexOf(s)!==-1&&(i.nodeName=i.nodeName.substring(0,a),i.objectName=s)}if(i.propertyName===null||i.propertyName.length===0)throw new Error("PropertyBinding: can not parse propertyName from trackName: "+e);return i}static findNode(e,t){if(t===void 0||t===""||t==="."||t===-1||t===e.name||t===e.uuid)return e;if(e.skeleton){let i=e.skeleton.getBoneByName(t);if(i!==void 0)return i}if(e.children){let i=function(s){for(let r=0;r<s.length;r++){let A=s[r];if(A.name===t||A.uuid===t)return A;let o=i(A.children);if(o)return o}return null},a=i(e.children);if(a)return a}return null}_getValue_unavailable(){}_setValue_unavailable(){}_getValue_direct(e,t){e[t]=this.targetObject[this.propertyName]}_getValue_array(e,t){let i=this.resolvedProperty;for(let a=0,s=i.length;a!==s;++a)e[t++]=i[a]}_getValue_arrayElement(e,t){e[t]=this.resolvedProperty[this.propertyIndex]}_getValue_toArray(e,t){this.resolvedProperty.toArray(e,t)}_setValue_direct(e,t){this.targetObject[this.propertyName]=e[t]}_setValue_direct_setNeedsUpdate(e,t){this.targetObject[this.propertyName]=e[t],this.targetObject.needsUpdate=!0}_setValue_direct_setMatrixWorldNeedsUpdate(e,t){this.targetObject[this.propertyName]=e[t],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_array(e,t){let i=this.resolvedProperty;for(let a=0,s=i.length;a!==s;++a)i[a]=e[t++]}_setValue_array_setNeedsUpdate(e,t){let i=this.resolvedProperty;for(let a=0,s=i.length;a!==s;++a)i[a]=e[t++];this.targetObject.needsUpdate=!0}_setValue_array_setMatrixWorldNeedsUpdate(e,t){let i=this.resolvedProperty;for(let a=0,s=i.length;a!==s;++a)i[a]=e[t++];this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_arrayElement(e,t){this.resolvedProperty[this.propertyIndex]=e[t]}_setValue_arrayElement_setNeedsUpdate(e,t){this.resolvedProperty[this.propertyIndex]=e[t],this.targetObject.needsUpdate=!0}_setValue_arrayElement_setMatrixWorldNeedsUpdate(e,t){this.resolvedProperty[this.propertyIndex]=e[t],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_fromArray(e,t){this.resolvedProperty.fromArray(e,t)}_setValue_fromArray_setNeedsUpdate(e,t){this.resolvedProperty.fromArray(e,t),this.targetObject.needsUpdate=!0}_setValue_fromArray_setMatrixWorldNeedsUpdate(e,t){this.resolvedProperty.fromArray(e,t),this.targetObject.matrixWorldNeedsUpdate=!0}_getValue_unbound(e,t){this.bind(),this.getValue(e,t)}_setValue_unbound(e,t){this.bind(),this.setValue(e,t)}bind(){let e=this.node,t=this.parsedPath,i=t.objectName,a=t.propertyName,s=t.propertyIndex;if(e||(e=n.findNode(this.rootNode,t.nodeName),this.node=e),this.getValue=this._getValue_unavailable,this.setValue=this._setValue_unavailable,!e){console.warn("THREE.PropertyBinding: No target node found for track: "+this.path+".");return}if(i){let c=t.objectIndex;switch(i){case"materials":if(!e.material){console.error("THREE.PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!e.material.materials){console.error("THREE.PropertyBinding: Can not bind to material.materials as node.material does not have a materials array.",this);return}e=e.material.materials;break;case"bones":if(!e.skeleton){console.error("THREE.PropertyBinding: Can not bind to bones as node does not have a skeleton.",this);return}e=e.skeleton.bones;for(let h=0;h<e.length;h++)if(e[h].name===c){c=h;break}break;case"map":if("map"in e){e=e.map;break}if(!e.material){console.error("THREE.PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!e.material.map){console.error("THREE.PropertyBinding: Can not bind to material.map as node.material does not have a map.",this);return}e=e.material.map;break;default:if(e[i]===void 0){console.error("THREE.PropertyBinding: Can not bind to objectName of node undefined.",this);return}e=e[i]}if(c!==void 0){if(e[c]===void 0){console.error("THREE.PropertyBinding: Trying to bind to objectIndex of objectName, but is undefined.",this,e);return}e=e[c]}}let r=e[a];if(r===void 0){let c=t.nodeName;console.error("THREE.PropertyBinding: Trying to update property for track: "+c+"."+a+" but it wasn't found.",e);return}let A=this.Versioning.None;this.targetObject=e,e.isMaterial===!0?A=this.Versioning.NeedsUpdate:e.isObject3D===!0&&(A=this.Versioning.MatrixWorldNeedsUpdate);let o=this.BindingType.Direct;if(s!==void 0){if(a==="morphTargetInfluences"){if(!e.geometry){console.error("THREE.PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.",this);return}if(!e.geometry.morphAttributes){console.error("THREE.PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.morphAttributes.",this);return}e.morphTargetDictionary[s]!==void 0&&(s=e.morphTargetDictionary[s])}o=this.BindingType.ArrayElement,this.resolvedProperty=r,this.propertyIndex=s}else r.fromArray!==void 0&&r.toArray!==void 0?(o=this.BindingType.HasFromToArray,this.resolvedProperty=r):Array.isArray(r)?(o=this.BindingType.EntireArray,this.resolvedProperty=r):this.propertyName=a;this.getValue=this.GetterByBindingType[o],this.setValue=this.SetterByBindingTypeAndVersioning[o][A]}unbind(){this.node=null,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}};At.Composite=Eo;At.prototype.BindingType={Direct:0,EntireArray:1,ArrayElement:2,HasFromToArray:3};At.prototype.Versioning={None:0,NeedsUpdate:1,MatrixWorldNeedsUpdate:2};At.prototype.GetterByBindingType=[At.prototype._getValue_direct,At.prototype._getValue_array,At.prototype._getValue_arrayElement,At.prototype._getValue_toArray];At.prototype.SetterByBindingTypeAndVersioning=[[At.prototype._setValue_direct,At.prototype._setValue_direct_setNeedsUpdate,At.prototype._setValue_direct_setMatrixWorldNeedsUpdate],[At.prototype._setValue_array,At.prototype._setValue_array_setNeedsUpdate,At.prototype._setValue_array_setMatrixWorldNeedsUpdate],[At.prototype._setValue_arrayElement,At.prototype._setValue_arrayElement_setNeedsUpdate,At.prototype._setValue_arrayElement_setMatrixWorldNeedsUpdate],[At.prototype._setValue_fromArray,At.prototype._setValue_fromArray_setNeedsUpdate,At.prototype._setValue_fromArray_setMatrixWorldNeedsUpdate]];var kb=new Float32Array(1);var sh=new Ke,Co=class{constructor(e,t,i=0,a=1/0){this.ray=new Yi(e,t),this.near=i,this.far=a,this.camera=null,this.layers=new Tn,this.params={Mesh:{},Line:{threshold:1},LOD:{},Points:{threshold:1},Sprite:{}}}set(e,t){this.ray.set(e,t)}setFromCamera(e,t){t.isPerspectiveCamera?(this.ray.origin.setFromMatrixPosition(t.matrixWorld),this.ray.direction.set(e.x,e.y,.5).unproject(t).sub(this.ray.origin).normalize(),this.camera=t):t.isOrthographicCamera?(this.ray.origin.set(e.x,e.y,(t.near+t.far)/(t.near-t.far)).unproject(t),this.ray.direction.set(0,0,-1).transformDirection(t.matrixWorld),this.camera=t):console.error("THREE.Raycaster: Unsupported camera type: "+t.type)}setFromXRController(e){return sh.identity().extractRotation(e.matrixWorld),this.ray.origin.setFromMatrixPosition(e.matrixWorld),this.ray.direction.set(0,0,-1).applyMatrix4(sh),this}intersectObject(e,t=!0,i=[]){return yo(e,this,i,t),i.sort(rh),i}intersectObjects(e,t=!0,i=[]){for(let a=0,s=e.length;a<s;a++)yo(e[a],this,i,t);return i.sort(rh),i}};function rh(n,e){return n.distance-e.distance}function yo(n,e,t,i){let a=!0;if(n.layers.test(e.layers)&&n.raycast(e,t)===!1&&(a=!1),a===!0&&i===!0){let s=n.children;for(let r=0,A=s.length;r<A;r++)yo(s[r],e,t,!0)}}var Bo=class{constructor(e=1,t=0,i=0){this.radius=e,this.phi=t,this.theta=i}set(e,t,i){return this.radius=e,this.phi=t,this.theta=i,this}copy(e){return this.radius=e.radius,this.phi=e.phi,this.theta=e.theta,this}makeSafe(){return this.phi=je(this.phi,1e-6,Math.PI-1e-6),this}setFromVector3(e){return this.setFromCartesianCoords(e.x,e.y,e.z)}setFromCartesianCoords(e,t,i){return this.radius=Math.sqrt(e*e+t*t+i*i),this.radius===0?(this.theta=0,this.phi=0):(this.theta=Math.atan2(e,i),this.phi=Math.acos(je(t/this.radius,-1,1))),this}clone(){return new this.constructor().copy(this)}};var xo=class extends Gs{constructor(e=10,t=10,i=4473924,a=8947848){i=new He(i),a=new He(a);let s=t/2,r=e/t,A=e/2,o=[],c=[];for(let m=0,f=0,u=-A;m<=t;m++,u+=r){o.push(-A,0,u,A,0,u),o.push(u,0,-A,u,0,A);let p=m===s?i:a;p.toArray(c,f),f+=3,p.toArray(c,f),f+=3,p.toArray(c,f),f+=3,p.toArray(c,f),f+=3}let h=new ut;h.setAttribute("position",new Je(o,3)),h.setAttribute("color",new Je(c,3));let l=new Ea({vertexColors:!0,toneMapped:!1});super(h,l),this.type="GridHelper"}dispose(){this.geometry.dispose(),this.material.dispose()}};var Mo=class extends Ai{constructor(e,t=null){super(),this.object=e,this.domElement=t,this.enabled=!0,this.state=-1,this.keys={},this.mouseButtons={LEFT:null,MIDDLE:null,RIGHT:null},this.touches={ONE:null,TWO:null}}connect(e){if(e===void 0){console.warn("THREE.Controls: connect() now requires an element.");return}this.domElement!==null&&this.disconnect(),this.domElement=e}disconnect(){}dispose(){}update(){}};function Wo(n,e,t,i){let a=xf(i);switch(t){case No:return n*e;case yr:return n*e/a.components*a.byteLength;case Br:return n*e/a.components*a.byteLength;case ko:return n*e*2/a.components*a.byteLength;case xr:return n*e*2/a.components*a.byteLength;case Po:return n*e*3/a.components*a.byteLength;case qt:return n*e*4/a.components*a.byteLength;case Mr:return n*e*4/a.components*a.byteLength;case La:case Oa:return Math.floor((n+3)/4)*Math.floor((e+3)/4)*8;case Ga:case Ha:return Math.floor((n+3)/4)*Math.floor((e+3)/4)*16;case vr:case _r:return Math.max(n,16)*Math.max(e,8)/4;case Sr:case wr:return Math.max(n,8)*Math.max(e,8)/2;case Dr:case Qr:return Math.floor((n+3)/4)*Math.floor((e+3)/4)*8;case Tr:return Math.floor((n+3)/4)*Math.floor((e+3)/4)*16;case Rr:return Math.floor((n+3)/4)*Math.floor((e+3)/4)*16;case Fr:return Math.floor((n+4)/5)*Math.floor((e+3)/4)*16;case Ur:return Math.floor((n+4)/5)*Math.floor((e+4)/5)*16;case Nr:return Math.floor((n+5)/6)*Math.floor((e+4)/5)*16;case Pr:return Math.floor((n+5)/6)*Math.floor((e+5)/6)*16;case kr:return Math.floor((n+7)/8)*Math.floor((e+4)/5)*16;case Lr:return Math.floor((n+7)/8)*Math.floor((e+5)/6)*16;case Or:return Math.floor((n+7)/8)*Math.floor((e+7)/8)*16;case Gr:return Math.floor((n+9)/10)*Math.floor((e+4)/5)*16;case Hr:return Math.floor((n+9)/10)*Math.floor((e+5)/6)*16;case zr:return Math.floor((n+9)/10)*Math.floor((e+7)/8)*16;case Vr:return Math.floor((n+9)/10)*Math.floor((e+9)/10)*16;case qr:return Math.floor((n+11)/12)*Math.floor((e+9)/10)*16;case jr:return Math.floor((n+11)/12)*Math.floor((e+11)/12)*16;case Wr:case Kr:case Jr:return Math.ceil(n/4)*Math.ceil(e/4)*16;case Yr:case Xr:return Math.ceil(n/4)*Math.ceil(e/4)*8;case Zr:case $r:return Math.ceil(n/4)*Math.ceil(e/4)*16}throw new Error(`Unable to determine texture byte length for ${t} format.`)}function xf(n){switch(n){case ei:case To:return{byteLength:1,components:1};case kn:case Ro:case Ln:return{byteLength:2,components:1};case Er:case Cr:return{byteLength:2,components:4};case ki:case Ir:case ti:return{byteLength:4,components:1};case Fo:case Uo:return{byteLength:4,components:3}}throw new Error(`Unknown texture type ${n}.`)}typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("register",{detail:{revision:"180"}}));typeof window<"u"&&(window.__THREE__?console.warn("WARNING: Multiple instances of Three.js being imported."):window.__THREE__="180");function wl(){let n=null,e=!1,t=null,i=null;function a(s,r){t(s,r),i=n.requestAnimationFrame(a)}return{start:function(){e!==!0&&t!==null&&(i=n.requestAnimationFrame(a),e=!0)},stop:function(){n.cancelAnimationFrame(i),e=!1},setAnimationLoop:function(s){t=s},setContext:function(s){n=s}}}function Sf(n){let e=new WeakMap;function t(A,o){let c=A.array,h=A.usage,l=c.byteLength,m=n.createBuffer();n.bindBuffer(o,m),n.bufferData(o,c,h),A.onUploadCallback();let f;if(c instanceof Float32Array)f=n.FLOAT;else if(typeof Float16Array<"u"&&c instanceof Float16Array)f=n.HALF_FLOAT;else if(c instanceof Uint16Array)A.isFloat16BufferAttribute?f=n.HALF_FLOAT:f=n.UNSIGNED_SHORT;else if(c instanceof Int16Array)f=n.SHORT;else if(c instanceof Uint32Array)f=n.UNSIGNED_INT;else if(c instanceof Int32Array)f=n.INT;else if(c instanceof Int8Array)f=n.BYTE;else if(c instanceof Uint8Array)f=n.UNSIGNED_BYTE;else if(c instanceof Uint8ClampedArray)f=n.UNSIGNED_BYTE;else throw new Error("THREE.WebGLAttributes: Unsupported buffer data format: "+c);return{buffer:m,type:f,bytesPerElement:c.BYTES_PER_ELEMENT,version:A.version,size:l}}function i(A,o,c){let h=o.array,l=o.updateRanges;if(n.bindBuffer(c,A),l.length===0)n.bufferSubData(c,0,h);else{l.sort((f,u)=>f.start-u.start);let m=0;for(let f=1;f<l.length;f++){let u=l[m],p=l[f];p.start<=u.start+u.count+1?u.count=Math.max(u.count,p.start+p.count-u.start):(++m,l[m]=p)}l.length=m+1;for(let f=0,u=l.length;f<u;f++){let p=l[f];n.bufferSubData(c,p.start*h.BYTES_PER_ELEMENT,h,p.start,p.count)}o.clearUpdateRanges()}o.onUploadCallback()}function a(A){return A.isInterleavedBufferAttribute&&(A=A.data),e.get(A)}function s(A){A.isInterleavedBufferAttribute&&(A=A.data);let o=e.get(A);o&&(n.deleteBuffer(o.buffer),e.delete(A))}function r(A,o){if(A.isInterleavedBufferAttribute&&(A=A.data),A.isGLBufferAttribute){let h=e.get(A);(!h||h.version<A.version)&&e.set(A,{buffer:A.buffer,type:A.type,bytesPerElement:A.elementSize,version:A.version});return}let c=e.get(A);if(c===void 0)e.set(A,t(A,o));else if(c.version<A.version){if(c.size!==A.array.byteLength)throw new Error("THREE.WebGLAttributes: The size of the buffer attribute's array buffer does not match the original size. Resizing buffer attributes is not supported.");i(c.buffer,A,o),c.version=A.version}}return{get:a,remove:s,update:r}}var vf=`#ifdef USE_ALPHAHASH
	if ( diffuseColor.a < getAlphaHashThreshold( vPosition ) ) discard;
#endif`,wf=`#ifdef USE_ALPHAHASH
	const float ALPHA_HASH_SCALE = 0.05;
	float hash2D( vec2 value ) {
		return fract( 1.0e4 * sin( 17.0 * value.x + 0.1 * value.y ) * ( 0.1 + abs( sin( 13.0 * value.y + value.x ) ) ) );
	}
	float hash3D( vec3 value ) {
		return hash2D( vec2( hash2D( value.xy ), value.z ) );
	}
	float getAlphaHashThreshold( vec3 position ) {
		float maxDeriv = max(
			length( dFdx( position.xyz ) ),
			length( dFdy( position.xyz ) )
		);
		float pixScale = 1.0 / ( ALPHA_HASH_SCALE * maxDeriv );
		vec2 pixScales = vec2(
			exp2( floor( log2( pixScale ) ) ),
			exp2( ceil( log2( pixScale ) ) )
		);
		vec2 alpha = vec2(
			hash3D( floor( pixScales.x * position.xyz ) ),
			hash3D( floor( pixScales.y * position.xyz ) )
		);
		float lerpFactor = fract( log2( pixScale ) );
		float x = ( 1.0 - lerpFactor ) * alpha.x + lerpFactor * alpha.y;
		float a = min( lerpFactor, 1.0 - lerpFactor );
		vec3 cases = vec3(
			x * x / ( 2.0 * a * ( 1.0 - a ) ),
			( x - 0.5 * a ) / ( 1.0 - a ),
			1.0 - ( ( 1.0 - x ) * ( 1.0 - x ) / ( 2.0 * a * ( 1.0 - a ) ) )
		);
		float threshold = ( x < ( 1.0 - a ) )
			? ( ( x < a ) ? cases.x : cases.y )
			: cases.z;
		return clamp( threshold , 1.0e-6, 1.0 );
	}
#endif`,_f=`#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).g;
#endif`,Df=`#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,Qf=`#ifdef USE_ALPHATEST
	#ifdef ALPHA_TO_COVERAGE
	diffuseColor.a = smoothstep( alphaTest, alphaTest + fwidth( diffuseColor.a ), diffuseColor.a );
	if ( diffuseColor.a == 0.0 ) discard;
	#else
	if ( diffuseColor.a < alphaTest ) discard;
	#endif
#endif`,Tf=`#ifdef USE_ALPHATEST
	uniform float alphaTest;
#endif`,Rf=`#ifdef USE_AOMAP
	float ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity + 1.0;
	reflectedLight.indirectDiffuse *= ambientOcclusion;
	#if defined( USE_CLEARCOAT ) 
		clearcoatSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_SHEEN ) 
		sheenSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_ENVMAP ) && defined( STANDARD )
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		reflectedLight.indirectSpecular *= computeSpecularOcclusion( dotNV, ambientOcclusion, material.roughness );
	#endif
#endif`,Ff=`#ifdef USE_AOMAP
	uniform sampler2D aoMap;
	uniform float aoMapIntensity;
#endif`,Uf=`#ifdef USE_BATCHING
	#if ! defined( GL_ANGLE_multi_draw )
	#define gl_DrawID _gl_DrawID
	uniform int _gl_DrawID;
	#endif
	uniform highp sampler2D batchingTexture;
	uniform highp usampler2D batchingIdTexture;
	mat4 getBatchingMatrix( const in float i ) {
		int size = textureSize( batchingTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( batchingTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( batchingTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( batchingTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( batchingTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
	float getIndirectIndex( const in int i ) {
		int size = textureSize( batchingIdTexture, 0 ).x;
		int x = i % size;
		int y = i / size;
		return float( texelFetch( batchingIdTexture, ivec2( x, y ), 0 ).r );
	}
#endif
#ifdef USE_BATCHING_COLOR
	uniform sampler2D batchingColorTexture;
	vec3 getBatchingColor( const in float i ) {
		int size = textureSize( batchingColorTexture, 0 ).x;
		int j = int( i );
		int x = j % size;
		int y = j / size;
		return texelFetch( batchingColorTexture, ivec2( x, y ), 0 ).rgb;
	}
#endif`,Nf=`#ifdef USE_BATCHING
	mat4 batchingMatrix = getBatchingMatrix( getIndirectIndex( gl_DrawID ) );
#endif`,Pf=`vec3 transformed = vec3( position );
#ifdef USE_ALPHAHASH
	vPosition = vec3( position );
#endif`,kf=`vec3 objectNormal = vec3( normal );
#ifdef USE_TANGENT
	vec3 objectTangent = vec3( tangent.xyz );
#endif`,Lf=`float G_BlinnPhong_Implicit( ) {
	return 0.25;
}
float D_BlinnPhong( const in float shininess, const in float dotNH ) {
	return RECIPROCAL_PI * ( shininess * 0.5 + 1.0 ) * pow( dotNH, shininess );
}
vec3 BRDF_BlinnPhong( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 specularColor, const in float shininess ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( specularColor, 1.0, dotVH );
	float G = G_BlinnPhong_Implicit( );
	float D = D_BlinnPhong( shininess, dotNH );
	return F * ( G * D );
} // validated`,Of=`#ifdef USE_IRIDESCENCE
	const mat3 XYZ_TO_REC709 = mat3(
		 3.2404542, -0.9692660,  0.0556434,
		-1.5371385,  1.8760108, -0.2040259,
		-0.4985314,  0.0415560,  1.0572252
	);
	vec3 Fresnel0ToIor( vec3 fresnel0 ) {
		vec3 sqrtF0 = sqrt( fresnel0 );
		return ( vec3( 1.0 ) + sqrtF0 ) / ( vec3( 1.0 ) - sqrtF0 );
	}
	vec3 IorToFresnel0( vec3 transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - vec3( incidentIor ) ) / ( transmittedIor + vec3( incidentIor ) ) );
	}
	float IorToFresnel0( float transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - incidentIor ) / ( transmittedIor + incidentIor ));
	}
	vec3 evalSensitivity( float OPD, vec3 shift ) {
		float phase = 2.0 * PI * OPD * 1.0e-9;
		vec3 val = vec3( 5.4856e-13, 4.4201e-13, 5.2481e-13 );
		vec3 pos = vec3( 1.6810e+06, 1.7953e+06, 2.2084e+06 );
		vec3 var = vec3( 4.3278e+09, 9.3046e+09, 6.6121e+09 );
		vec3 xyz = val * sqrt( 2.0 * PI * var ) * cos( pos * phase + shift ) * exp( - pow2( phase ) * var );
		xyz.x += 9.7470e-14 * sqrt( 2.0 * PI * 4.5282e+09 ) * cos( 2.2399e+06 * phase + shift[ 0 ] ) * exp( - 4.5282e+09 * pow2( phase ) );
		xyz /= 1.0685e-7;
		vec3 rgb = XYZ_TO_REC709 * xyz;
		return rgb;
	}
	vec3 evalIridescence( float outsideIOR, float eta2, float cosTheta1, float thinFilmThickness, vec3 baseF0 ) {
		vec3 I;
		float iridescenceIOR = mix( outsideIOR, eta2, smoothstep( 0.0, 0.03, thinFilmThickness ) );
		float sinTheta2Sq = pow2( outsideIOR / iridescenceIOR ) * ( 1.0 - pow2( cosTheta1 ) );
		float cosTheta2Sq = 1.0 - sinTheta2Sq;
		if ( cosTheta2Sq < 0.0 ) {
			return vec3( 1.0 );
		}
		float cosTheta2 = sqrt( cosTheta2Sq );
		float R0 = IorToFresnel0( iridescenceIOR, outsideIOR );
		float R12 = F_Schlick( R0, 1.0, cosTheta1 );
		float T121 = 1.0 - R12;
		float phi12 = 0.0;
		if ( iridescenceIOR < outsideIOR ) phi12 = PI;
		float phi21 = PI - phi12;
		vec3 baseIOR = Fresnel0ToIor( clamp( baseF0, 0.0, 0.9999 ) );		vec3 R1 = IorToFresnel0( baseIOR, iridescenceIOR );
		vec3 R23 = F_Schlick( R1, 1.0, cosTheta2 );
		vec3 phi23 = vec3( 0.0 );
		if ( baseIOR[ 0 ] < iridescenceIOR ) phi23[ 0 ] = PI;
		if ( baseIOR[ 1 ] < iridescenceIOR ) phi23[ 1 ] = PI;
		if ( baseIOR[ 2 ] < iridescenceIOR ) phi23[ 2 ] = PI;
		float OPD = 2.0 * iridescenceIOR * thinFilmThickness * cosTheta2;
		vec3 phi = vec3( phi21 ) + phi23;
		vec3 R123 = clamp( R12 * R23, 1e-5, 0.9999 );
		vec3 r123 = sqrt( R123 );
		vec3 Rs = pow2( T121 ) * R23 / ( vec3( 1.0 ) - R123 );
		vec3 C0 = R12 + Rs;
		I = C0;
		vec3 Cm = Rs - T121;
		for ( int m = 1; m <= 2; ++ m ) {
			Cm *= r123;
			vec3 Sm = 2.0 * evalSensitivity( float( m ) * OPD, float( m ) * phi );
			I += Cm * Sm;
		}
		return max( I, vec3( 0.0 ) );
	}
#endif`,Gf=`#ifdef USE_BUMPMAP
	uniform sampler2D bumpMap;
	uniform float bumpScale;
	vec2 dHdxy_fwd() {
		vec2 dSTdx = dFdx( vBumpMapUv );
		vec2 dSTdy = dFdy( vBumpMapUv );
		float Hll = bumpScale * texture2D( bumpMap, vBumpMapUv ).x;
		float dBx = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdx ).x - Hll;
		float dBy = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdy ).x - Hll;
		return vec2( dBx, dBy );
	}
	vec3 perturbNormalArb( vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection ) {
		vec3 vSigmaX = normalize( dFdx( surf_pos.xyz ) );
		vec3 vSigmaY = normalize( dFdy( surf_pos.xyz ) );
		vec3 vN = surf_norm;
		vec3 R1 = cross( vSigmaY, vN );
		vec3 R2 = cross( vN, vSigmaX );
		float fDet = dot( vSigmaX, R1 ) * faceDirection;
		vec3 vGrad = sign( fDet ) * ( dHdxy.x * R1 + dHdxy.y * R2 );
		return normalize( abs( fDet ) * surf_norm - vGrad );
	}
#endif`,Hf=`#if NUM_CLIPPING_PLANES > 0
	vec4 plane;
	#ifdef ALPHA_TO_COVERAGE
		float distanceToPlane, distanceGradient;
		float clipOpacity = 1.0;
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
			distanceGradient = fwidth( distanceToPlane ) / 2.0;
			clipOpacity *= smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			if ( clipOpacity == 0.0 ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			float unionClipOpacity = 1.0;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
				distanceGradient = fwidth( distanceToPlane ) / 2.0;
				unionClipOpacity *= 1.0 - smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			}
			#pragma unroll_loop_end
			clipOpacity *= 1.0 - unionClipOpacity;
		#endif
		diffuseColor.a *= clipOpacity;
		if ( diffuseColor.a == 0.0 ) discard;
	#else
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			if ( dot( vClipPosition, plane.xyz ) > plane.w ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			bool clipped = true;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				clipped = ( dot( vClipPosition, plane.xyz ) > plane.w ) && clipped;
			}
			#pragma unroll_loop_end
			if ( clipped ) discard;
		#endif
	#endif
#endif`,zf=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
	uniform vec4 clippingPlanes[ NUM_CLIPPING_PLANES ];
#endif`,Vf=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
#endif`,qf=`#if NUM_CLIPPING_PLANES > 0
	vClipPosition = - mvPosition.xyz;
#endif`,jf=`#if defined( USE_COLOR_ALPHA )
	diffuseColor *= vColor;
#elif defined( USE_COLOR )
	diffuseColor.rgb *= vColor;
#endif`,Wf=`#if defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#elif defined( USE_COLOR )
	varying vec3 vColor;
#endif`,Kf=`#if defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#elif defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	varying vec3 vColor;
#endif`,Jf=`#if defined( USE_COLOR_ALPHA )
	vColor = vec4( 1.0 );
#elif defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	vColor = vec3( 1.0 );
#endif
#ifdef USE_COLOR
	vColor *= color;
#endif
#ifdef USE_INSTANCING_COLOR
	vColor.xyz *= instanceColor.xyz;
#endif
#ifdef USE_BATCHING_COLOR
	vec3 batchingColor = getBatchingColor( getIndirectIndex( gl_DrawID ) );
	vColor.xyz *= batchingColor.xyz;
#endif`,Yf=`#define PI 3.141592653589793
#define PI2 6.283185307179586
#define PI_HALF 1.5707963267948966
#define RECIPROCAL_PI 0.3183098861837907
#define RECIPROCAL_PI2 0.15915494309189535
#define EPSILON 1e-6
#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
#define whiteComplement( a ) ( 1.0 - saturate( a ) )
float pow2( const in float x ) { return x*x; }
vec3 pow2( const in vec3 x ) { return x*x; }
float pow3( const in float x ) { return x*x*x; }
float pow4( const in float x ) { float x2 = x*x; return x2*x2; }
float max3( const in vec3 v ) { return max( max( v.x, v.y ), v.z ); }
float average( const in vec3 v ) { return dot( v, vec3( 0.3333333 ) ); }
highp float rand( const in vec2 uv ) {
	const highp float a = 12.9898, b = 78.233, c = 43758.5453;
	highp float dt = dot( uv.xy, vec2( a,b ) ), sn = mod( dt, PI );
	return fract( sin( sn ) * c );
}
#ifdef HIGH_PRECISION
	float precisionSafeLength( vec3 v ) { return length( v ); }
#else
	float precisionSafeLength( vec3 v ) {
		float maxComponent = max3( abs( v ) );
		return length( v / maxComponent ) * maxComponent;
	}
#endif
struct IncidentLight {
	vec3 color;
	vec3 direction;
	bool visible;
};
struct ReflectedLight {
	vec3 directDiffuse;
	vec3 directSpecular;
	vec3 indirectDiffuse;
	vec3 indirectSpecular;
};
#ifdef USE_ALPHAHASH
	varying vec3 vPosition;
#endif
vec3 transformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );
}
vec3 inverseTransformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( vec4( dir, 0.0 ) * matrix ).xyz );
}
mat3 transposeMat3( const in mat3 m ) {
	mat3 tmp;
	tmp[ 0 ] = vec3( m[ 0 ].x, m[ 1 ].x, m[ 2 ].x );
	tmp[ 1 ] = vec3( m[ 0 ].y, m[ 1 ].y, m[ 2 ].y );
	tmp[ 2 ] = vec3( m[ 0 ].z, m[ 1 ].z, m[ 2 ].z );
	return tmp;
}
bool isPerspectiveMatrix( mat4 m ) {
	return m[ 2 ][ 3 ] == - 1.0;
}
vec2 equirectUv( in vec3 dir ) {
	float u = atan( dir.z, dir.x ) * RECIPROCAL_PI2 + 0.5;
	float v = asin( clamp( dir.y, - 1.0, 1.0 ) ) * RECIPROCAL_PI + 0.5;
	return vec2( u, v );
}
vec3 BRDF_Lambert( const in vec3 diffuseColor ) {
	return RECIPROCAL_PI * diffuseColor;
}
vec3 F_Schlick( const in vec3 f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
}
float F_Schlick( const in float f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
} // validated`,Xf=`#ifdef ENVMAP_TYPE_CUBE_UV
	#define cubeUV_minMipLevel 4.0
	#define cubeUV_minTileSize 16.0
	float getFace( vec3 direction ) {
		vec3 absDirection = abs( direction );
		float face = - 1.0;
		if ( absDirection.x > absDirection.z ) {
			if ( absDirection.x > absDirection.y )
				face = direction.x > 0.0 ? 0.0 : 3.0;
			else
				face = direction.y > 0.0 ? 1.0 : 4.0;
		} else {
			if ( absDirection.z > absDirection.y )
				face = direction.z > 0.0 ? 2.0 : 5.0;
			else
				face = direction.y > 0.0 ? 1.0 : 4.0;
		}
		return face;
	}
	vec2 getUV( vec3 direction, float face ) {
		vec2 uv;
		if ( face == 0.0 ) {
			uv = vec2( direction.z, direction.y ) / abs( direction.x );
		} else if ( face == 1.0 ) {
			uv = vec2( - direction.x, - direction.z ) / abs( direction.y );
		} else if ( face == 2.0 ) {
			uv = vec2( - direction.x, direction.y ) / abs( direction.z );
		} else if ( face == 3.0 ) {
			uv = vec2( - direction.z, direction.y ) / abs( direction.x );
		} else if ( face == 4.0 ) {
			uv = vec2( - direction.x, direction.z ) / abs( direction.y );
		} else {
			uv = vec2( direction.x, direction.y ) / abs( direction.z );
		}
		return 0.5 * ( uv + 1.0 );
	}
	vec3 bilinearCubeUV( sampler2D envMap, vec3 direction, float mipInt ) {
		float face = getFace( direction );
		float filterInt = max( cubeUV_minMipLevel - mipInt, 0.0 );
		mipInt = max( mipInt, cubeUV_minMipLevel );
		float faceSize = exp2( mipInt );
		highp vec2 uv = getUV( direction, face ) * ( faceSize - 2.0 ) + 1.0;
		if ( face > 2.0 ) {
			uv.y += faceSize;
			face -= 3.0;
		}
		uv.x += face * faceSize;
		uv.x += filterInt * 3.0 * cubeUV_minTileSize;
		uv.y += 4.0 * ( exp2( CUBEUV_MAX_MIP ) - faceSize );
		uv.x *= CUBEUV_TEXEL_WIDTH;
		uv.y *= CUBEUV_TEXEL_HEIGHT;
		#ifdef texture2DGradEXT
			return texture2DGradEXT( envMap, uv, vec2( 0.0 ), vec2( 0.0 ) ).rgb;
		#else
			return texture2D( envMap, uv ).rgb;
		#endif
	}
	#define cubeUV_r0 1.0
	#define cubeUV_m0 - 2.0
	#define cubeUV_r1 0.8
	#define cubeUV_m1 - 1.0
	#define cubeUV_r4 0.4
	#define cubeUV_m4 2.0
	#define cubeUV_r5 0.305
	#define cubeUV_m5 3.0
	#define cubeUV_r6 0.21
	#define cubeUV_m6 4.0
	float roughnessToMip( float roughness ) {
		float mip = 0.0;
		if ( roughness >= cubeUV_r1 ) {
			mip = ( cubeUV_r0 - roughness ) * ( cubeUV_m1 - cubeUV_m0 ) / ( cubeUV_r0 - cubeUV_r1 ) + cubeUV_m0;
		} else if ( roughness >= cubeUV_r4 ) {
			mip = ( cubeUV_r1 - roughness ) * ( cubeUV_m4 - cubeUV_m1 ) / ( cubeUV_r1 - cubeUV_r4 ) + cubeUV_m1;
		} else if ( roughness >= cubeUV_r5 ) {
			mip = ( cubeUV_r4 - roughness ) * ( cubeUV_m5 - cubeUV_m4 ) / ( cubeUV_r4 - cubeUV_r5 ) + cubeUV_m4;
		} else if ( roughness >= cubeUV_r6 ) {
			mip = ( cubeUV_r5 - roughness ) * ( cubeUV_m6 - cubeUV_m5 ) / ( cubeUV_r5 - cubeUV_r6 ) + cubeUV_m5;
		} else {
			mip = - 2.0 * log2( 1.16 * roughness );		}
		return mip;
	}
	vec4 textureCubeUV( sampler2D envMap, vec3 sampleDir, float roughness ) {
		float mip = clamp( roughnessToMip( roughness ), cubeUV_m0, CUBEUV_MAX_MIP );
		float mipF = fract( mip );
		float mipInt = floor( mip );
		vec3 color0 = bilinearCubeUV( envMap, sampleDir, mipInt );
		if ( mipF == 0.0 ) {
			return vec4( color0, 1.0 );
		} else {
			vec3 color1 = bilinearCubeUV( envMap, sampleDir, mipInt + 1.0 );
			return vec4( mix( color0, color1, mipF ), 1.0 );
		}
	}
#endif`,Zf=`vec3 transformedNormal = objectNormal;
#ifdef USE_TANGENT
	vec3 transformedTangent = objectTangent;
#endif
#ifdef USE_BATCHING
	mat3 bm = mat3( batchingMatrix );
	transformedNormal /= vec3( dot( bm[ 0 ], bm[ 0 ] ), dot( bm[ 1 ], bm[ 1 ] ), dot( bm[ 2 ], bm[ 2 ] ) );
	transformedNormal = bm * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = bm * transformedTangent;
	#endif
#endif
#ifdef USE_INSTANCING
	mat3 im = mat3( instanceMatrix );
	transformedNormal /= vec3( dot( im[ 0 ], im[ 0 ] ), dot( im[ 1 ], im[ 1 ] ), dot( im[ 2 ], im[ 2 ] ) );
	transformedNormal = im * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = im * transformedTangent;
	#endif
#endif
transformedNormal = normalMatrix * transformedNormal;
#ifdef FLIP_SIDED
	transformedNormal = - transformedNormal;
#endif
#ifdef USE_TANGENT
	transformedTangent = ( modelViewMatrix * vec4( transformedTangent, 0.0 ) ).xyz;
	#ifdef FLIP_SIDED
		transformedTangent = - transformedTangent;
	#endif
#endif`,$f=`#ifdef USE_DISPLACEMENTMAP
	uniform sampler2D displacementMap;
	uniform float displacementScale;
	uniform float displacementBias;
#endif`,eu=`#ifdef USE_DISPLACEMENTMAP
	transformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias );
#endif`,tu=`#ifdef USE_EMISSIVEMAP
	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
	#ifdef DECODE_VIDEO_TEXTURE_EMISSIVE
		emissiveColor = sRGBTransferEOTF( emissiveColor );
	#endif
	totalEmissiveRadiance *= emissiveColor.rgb;
#endif`,iu=`#ifdef USE_EMISSIVEMAP
	uniform sampler2D emissiveMap;
#endif`,nu="gl_FragColor = linearToOutputTexel( gl_FragColor );",au=`vec4 LinearTransferOETF( in vec4 value ) {
	return value;
}
vec4 sRGBTransferEOTF( in vec4 value ) {
	return vec4( mix( pow( value.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), value.rgb * 0.0773993808, vec3( lessThanEqual( value.rgb, vec3( 0.04045 ) ) ) ), value.a );
}
vec4 sRGBTransferOETF( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}`,su=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vec3 cameraToFrag;
		if ( isOrthographic ) {
			cameraToFrag = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToFrag = normalize( vWorldPosition - cameraPosition );
		}
		vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vec3 reflectVec = reflect( cameraToFrag, worldNormal );
		#else
			vec3 reflectVec = refract( cameraToFrag, worldNormal, refractionRatio );
		#endif
	#else
		vec3 reflectVec = vReflect;
	#endif
	#ifdef ENVMAP_TYPE_CUBE
		vec4 envColor = textureCube( envMap, envMapRotation * vec3( flipEnvMap * reflectVec.x, reflectVec.yz ) );
	#else
		vec4 envColor = vec4( 0.0 );
	#endif
	#ifdef ENVMAP_BLENDING_MULTIPLY
		outgoingLight = mix( outgoingLight, outgoingLight * envColor.xyz, specularStrength * reflectivity );
	#elif defined( ENVMAP_BLENDING_MIX )
		outgoingLight = mix( outgoingLight, envColor.xyz, specularStrength * reflectivity );
	#elif defined( ENVMAP_BLENDING_ADD )
		outgoingLight += envColor.xyz * specularStrength * reflectivity;
	#endif
#endif`,ru=`#ifdef USE_ENVMAP
	uniform float envMapIntensity;
	uniform float flipEnvMap;
	uniform mat3 envMapRotation;
	#ifdef ENVMAP_TYPE_CUBE
		uniform samplerCube envMap;
	#else
		uniform sampler2D envMap;
	#endif
	
#endif`,Au=`#ifdef USE_ENVMAP
	uniform float reflectivity;
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		varying vec3 vWorldPosition;
		uniform float refractionRatio;
	#else
		varying vec3 vReflect;
	#endif
#endif`,ou=`#ifdef USE_ENVMAP
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		
		varying vec3 vWorldPosition;
	#else
		varying vec3 vReflect;
		uniform float refractionRatio;
	#endif
#endif`,cu=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vWorldPosition = worldPosition.xyz;
	#else
		vec3 cameraToVertex;
		if ( isOrthographic ) {
			cameraToVertex = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToVertex = normalize( worldPosition.xyz - cameraPosition );
		}
		vec3 worldNormal = inverseTransformDirection( transformedNormal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vReflect = reflect( cameraToVertex, worldNormal );
		#else
			vReflect = refract( cameraToVertex, worldNormal, refractionRatio );
		#endif
	#endif
#endif`,hu=`#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
#endif`,lu=`#ifdef USE_FOG
	varying float vFogDepth;
#endif`,du=`#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`,fu=`#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`,uu=`#ifdef USE_GRADIENTMAP
	uniform sampler2D gradientMap;
#endif
vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
	float dotNL = dot( normal, lightDirection );
	vec2 coord = vec2( dotNL * 0.5 + 0.5, 0.0 );
	#ifdef USE_GRADIENTMAP
		return vec3( texture2D( gradientMap, coord ).r );
	#else
		vec2 fw = fwidth( coord ) * 0.5;
		return mix( vec3( 0.7 ), vec3( 1.0 ), smoothstep( 0.7 - fw.x, 0.7 + fw.x, coord.x ) );
	#endif
}`,gu=`#ifdef USE_LIGHTMAP
	uniform sampler2D lightMap;
	uniform float lightMapIntensity;
#endif`,pu=`LambertMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularStrength = specularStrength;`,mu=`varying vec3 vViewPosition;
struct LambertMaterial {
	vec3 diffuseColor;
	float specularStrength;
};
void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Lambert
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert`,bu=`uniform bool receiveShadow;
uniform vec3 ambientLightColor;
#if defined( USE_LIGHT_PROBES )
	uniform vec3 lightProbe[ 9 ];
#endif
vec3 shGetIrradianceAt( in vec3 normal, in vec3 shCoefficients[ 9 ] ) {
	float x = normal.x, y = normal.y, z = normal.z;
	vec3 result = shCoefficients[ 0 ] * 0.886227;
	result += shCoefficients[ 1 ] * 2.0 * 0.511664 * y;
	result += shCoefficients[ 2 ] * 2.0 * 0.511664 * z;
	result += shCoefficients[ 3 ] * 2.0 * 0.511664 * x;
	result += shCoefficients[ 4 ] * 2.0 * 0.429043 * x * y;
	result += shCoefficients[ 5 ] * 2.0 * 0.429043 * y * z;
	result += shCoefficients[ 6 ] * ( 0.743125 * z * z - 0.247708 );
	result += shCoefficients[ 7 ] * 2.0 * 0.429043 * x * z;
	result += shCoefficients[ 8 ] * 0.429043 * ( x * x - y * y );
	return result;
}
vec3 getLightProbeIrradiance( const in vec3 lightProbe[ 9 ], const in vec3 normal ) {
	vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
	vec3 irradiance = shGetIrradianceAt( worldNormal, lightProbe );
	return irradiance;
}
vec3 getAmbientLightIrradiance( const in vec3 ambientLightColor ) {
	vec3 irradiance = ambientLightColor;
	return irradiance;
}
float getDistanceAttenuation( const in float lightDistance, const in float cutoffDistance, const in float decayExponent ) {
	float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );
	if ( cutoffDistance > 0.0 ) {
		distanceFalloff *= pow2( saturate( 1.0 - pow4( lightDistance / cutoffDistance ) ) );
	}
	return distanceFalloff;
}
float getSpotAttenuation( const in float coneCosine, const in float penumbraCosine, const in float angleCosine ) {
	return smoothstep( coneCosine, penumbraCosine, angleCosine );
}
#if NUM_DIR_LIGHTS > 0
	struct DirectionalLight {
		vec3 direction;
		vec3 color;
	};
	uniform DirectionalLight directionalLights[ NUM_DIR_LIGHTS ];
	void getDirectionalLightInfo( const in DirectionalLight directionalLight, out IncidentLight light ) {
		light.color = directionalLight.color;
		light.direction = directionalLight.direction;
		light.visible = true;
	}
#endif
#if NUM_POINT_LIGHTS > 0
	struct PointLight {
		vec3 position;
		vec3 color;
		float distance;
		float decay;
	};
	uniform PointLight pointLights[ NUM_POINT_LIGHTS ];
	void getPointLightInfo( const in PointLight pointLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = pointLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float lightDistance = length( lVector );
		light.color = pointLight.color;
		light.color *= getDistanceAttenuation( lightDistance, pointLight.distance, pointLight.decay );
		light.visible = ( light.color != vec3( 0.0 ) );
	}
#endif
#if NUM_SPOT_LIGHTS > 0
	struct SpotLight {
		vec3 position;
		vec3 direction;
		vec3 color;
		float distance;
		float decay;
		float coneCos;
		float penumbraCos;
	};
	uniform SpotLight spotLights[ NUM_SPOT_LIGHTS ];
	void getSpotLightInfo( const in SpotLight spotLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = spotLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float angleCos = dot( light.direction, spotLight.direction );
		float spotAttenuation = getSpotAttenuation( spotLight.coneCos, spotLight.penumbraCos, angleCos );
		if ( spotAttenuation > 0.0 ) {
			float lightDistance = length( lVector );
			light.color = spotLight.color * spotAttenuation;
			light.color *= getDistanceAttenuation( lightDistance, spotLight.distance, spotLight.decay );
			light.visible = ( light.color != vec3( 0.0 ) );
		} else {
			light.color = vec3( 0.0 );
			light.visible = false;
		}
	}
#endif
#if NUM_RECT_AREA_LIGHTS > 0
	struct RectAreaLight {
		vec3 color;
		vec3 position;
		vec3 halfWidth;
		vec3 halfHeight;
	};
	uniform sampler2D ltc_1;	uniform sampler2D ltc_2;
	uniform RectAreaLight rectAreaLights[ NUM_RECT_AREA_LIGHTS ];
#endif
#if NUM_HEMI_LIGHTS > 0
	struct HemisphereLight {
		vec3 direction;
		vec3 skyColor;
		vec3 groundColor;
	};
	uniform HemisphereLight hemisphereLights[ NUM_HEMI_LIGHTS ];
	vec3 getHemisphereLightIrradiance( const in HemisphereLight hemiLight, const in vec3 normal ) {
		float dotNL = dot( normal, hemiLight.direction );
		float hemiDiffuseWeight = 0.5 * dotNL + 0.5;
		vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );
		return irradiance;
	}
#endif`,Iu=`#ifdef USE_ENVMAP
	vec3 getIBLIrradiance( const in vec3 normal ) {
		#ifdef ENVMAP_TYPE_CUBE_UV
			vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
			vec4 envMapColor = textureCubeUV( envMap, envMapRotation * worldNormal, 1.0 );
			return PI * envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	vec3 getIBLRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
		#ifdef ENVMAP_TYPE_CUBE_UV
			vec3 reflectVec = reflect( - viewDir, normal );
			reflectVec = normalize( mix( reflectVec, normal, roughness * roughness) );
			reflectVec = inverseTransformDirection( reflectVec, viewMatrix );
			vec4 envMapColor = textureCubeUV( envMap, envMapRotation * reflectVec, roughness );
			return envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	#ifdef USE_ANISOTROPY
		vec3 getIBLAnisotropyRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
			#ifdef ENVMAP_TYPE_CUBE_UV
				vec3 bentNormal = cross( bitangent, viewDir );
				bentNormal = normalize( cross( bentNormal, bitangent ) );
				bentNormal = normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
				return getIBLRadiance( viewDir, bentNormal, roughness );
			#else
				return vec3( 0.0 );
			#endif
		}
	#endif
#endif`,Eu=`ToonMaterial material;
material.diffuseColor = diffuseColor.rgb;`,Cu=`varying vec3 vViewPosition;
struct ToonMaterial {
	vec3 diffuseColor;
};
void RE_Direct_Toon( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 irradiance = getGradientIrradiance( geometryNormal, directLight.direction ) * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Toon( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Toon
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Toon`,yu=`BlinnPhongMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularColor = specular;
material.specularShininess = shininess;
material.specularStrength = specularStrength;`,Bu=`varying vec3 vViewPosition;
struct BlinnPhongMaterial {
	vec3 diffuseColor;
	vec3 specularColor;
	float specularShininess;
	float specularStrength;
};
void RE_Direct_BlinnPhong( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
	reflectedLight.directSpecular += irradiance * BRDF_BlinnPhong( directLight.direction, geometryViewDir, geometryNormal, material.specularColor, material.specularShininess ) * material.specularStrength;
}
void RE_IndirectDiffuse_BlinnPhong( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_BlinnPhong
#define RE_IndirectDiffuse		RE_IndirectDiffuse_BlinnPhong`,xu=`PhysicalMaterial material;
material.diffuseColor = diffuseColor.rgb * ( 1.0 - metalnessFactor );
vec3 dxy = max( abs( dFdx( nonPerturbedNormal ) ), abs( dFdy( nonPerturbedNormal ) ) );
float geometryRoughness = max( max( dxy.x, dxy.y ), dxy.z );
material.roughness = max( roughnessFactor, 0.0525 );material.roughness += geometryRoughness;
material.roughness = min( material.roughness, 1.0 );
#ifdef IOR
	material.ior = ior;
	#ifdef USE_SPECULAR
		float specularIntensityFactor = specularIntensity;
		vec3 specularColorFactor = specularColor;
		#ifdef USE_SPECULAR_COLORMAP
			specularColorFactor *= texture2D( specularColorMap, vSpecularColorMapUv ).rgb;
		#endif
		#ifdef USE_SPECULAR_INTENSITYMAP
			specularIntensityFactor *= texture2D( specularIntensityMap, vSpecularIntensityMapUv ).a;
		#endif
		material.specularF90 = mix( specularIntensityFactor, 1.0, metalnessFactor );
	#else
		float specularIntensityFactor = 1.0;
		vec3 specularColorFactor = vec3( 1.0 );
		material.specularF90 = 1.0;
	#endif
	material.specularColor = mix( min( pow2( ( material.ior - 1.0 ) / ( material.ior + 1.0 ) ) * specularColorFactor, vec3( 1.0 ) ) * specularIntensityFactor, diffuseColor.rgb, metalnessFactor );
#else
	material.specularColor = mix( vec3( 0.04 ), diffuseColor.rgb, metalnessFactor );
	material.specularF90 = 1.0;
#endif
#ifdef USE_CLEARCOAT
	material.clearcoat = clearcoat;
	material.clearcoatRoughness = clearcoatRoughness;
	material.clearcoatF0 = vec3( 0.04 );
	material.clearcoatF90 = 1.0;
	#ifdef USE_CLEARCOATMAP
		material.clearcoat *= texture2D( clearcoatMap, vClearcoatMapUv ).x;
	#endif
	#ifdef USE_CLEARCOAT_ROUGHNESSMAP
		material.clearcoatRoughness *= texture2D( clearcoatRoughnessMap, vClearcoatRoughnessMapUv ).y;
	#endif
	material.clearcoat = saturate( material.clearcoat );	material.clearcoatRoughness = max( material.clearcoatRoughness, 0.0525 );
	material.clearcoatRoughness += geometryRoughness;
	material.clearcoatRoughness = min( material.clearcoatRoughness, 1.0 );
#endif
#ifdef USE_DISPERSION
	material.dispersion = dispersion;
#endif
#ifdef USE_IRIDESCENCE
	material.iridescence = iridescence;
	material.iridescenceIOR = iridescenceIOR;
	#ifdef USE_IRIDESCENCEMAP
		material.iridescence *= texture2D( iridescenceMap, vIridescenceMapUv ).r;
	#endif
	#ifdef USE_IRIDESCENCE_THICKNESSMAP
		material.iridescenceThickness = (iridescenceThicknessMaximum - iridescenceThicknessMinimum) * texture2D( iridescenceThicknessMap, vIridescenceThicknessMapUv ).g + iridescenceThicknessMinimum;
	#else
		material.iridescenceThickness = iridescenceThicknessMaximum;
	#endif
#endif
#ifdef USE_SHEEN
	material.sheenColor = sheenColor;
	#ifdef USE_SHEEN_COLORMAP
		material.sheenColor *= texture2D( sheenColorMap, vSheenColorMapUv ).rgb;
	#endif
	material.sheenRoughness = clamp( sheenRoughness, 0.07, 1.0 );
	#ifdef USE_SHEEN_ROUGHNESSMAP
		material.sheenRoughness *= texture2D( sheenRoughnessMap, vSheenRoughnessMapUv ).a;
	#endif
#endif
#ifdef USE_ANISOTROPY
	#ifdef USE_ANISOTROPYMAP
		mat2 anisotropyMat = mat2( anisotropyVector.x, anisotropyVector.y, - anisotropyVector.y, anisotropyVector.x );
		vec3 anisotropyPolar = texture2D( anisotropyMap, vAnisotropyMapUv ).rgb;
		vec2 anisotropyV = anisotropyMat * normalize( 2.0 * anisotropyPolar.rg - vec2( 1.0 ) ) * anisotropyPolar.b;
	#else
		vec2 anisotropyV = anisotropyVector;
	#endif
	material.anisotropy = length( anisotropyV );
	if( material.anisotropy == 0.0 ) {
		anisotropyV = vec2( 1.0, 0.0 );
	} else {
		anisotropyV /= material.anisotropy;
		material.anisotropy = saturate( material.anisotropy );
	}
	material.alphaT = mix( pow2( material.roughness ), 1.0, pow2( material.anisotropy ) );
	material.anisotropyT = tbn[ 0 ] * anisotropyV.x + tbn[ 1 ] * anisotropyV.y;
	material.anisotropyB = tbn[ 1 ] * anisotropyV.x - tbn[ 0 ] * anisotropyV.y;
#endif`,Mu=`struct PhysicalMaterial {
	vec3 diffuseColor;
	float roughness;
	vec3 specularColor;
	float specularF90;
	float dispersion;
	#ifdef USE_CLEARCOAT
		float clearcoat;
		float clearcoatRoughness;
		vec3 clearcoatF0;
		float clearcoatF90;
	#endif
	#ifdef USE_IRIDESCENCE
		float iridescence;
		float iridescenceIOR;
		float iridescenceThickness;
		vec3 iridescenceFresnel;
		vec3 iridescenceF0;
	#endif
	#ifdef USE_SHEEN
		vec3 sheenColor;
		float sheenRoughness;
	#endif
	#ifdef IOR
		float ior;
	#endif
	#ifdef USE_TRANSMISSION
		float transmission;
		float transmissionAlpha;
		float thickness;
		float attenuationDistance;
		vec3 attenuationColor;
	#endif
	#ifdef USE_ANISOTROPY
		float anisotropy;
		float alphaT;
		vec3 anisotropyT;
		vec3 anisotropyB;
	#endif
};
vec3 clearcoatSpecularDirect = vec3( 0.0 );
vec3 clearcoatSpecularIndirect = vec3( 0.0 );
vec3 sheenSpecularDirect = vec3( 0.0 );
vec3 sheenSpecularIndirect = vec3(0.0 );
vec3 Schlick_to_F0( const in vec3 f, const in float f90, const in float dotVH ) {
    float x = clamp( 1.0 - dotVH, 0.0, 1.0 );
    float x2 = x * x;
    float x5 = clamp( x * x2 * x2, 0.0, 0.9999 );
    return ( f - vec3( f90 ) * x5 ) / ( 1.0 - x5 );
}
float V_GGX_SmithCorrelated( const in float alpha, const in float dotNL, const in float dotNV ) {
	float a2 = pow2( alpha );
	float gv = dotNL * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNV ) );
	float gl = dotNV * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNL ) );
	return 0.5 / max( gv + gl, EPSILON );
}
float D_GGX( const in float alpha, const in float dotNH ) {
	float a2 = pow2( alpha );
	float denom = pow2( dotNH ) * ( a2 - 1.0 ) + 1.0;
	return RECIPROCAL_PI * a2 / pow2( denom );
}
#ifdef USE_ANISOTROPY
	float V_GGX_SmithCorrelated_Anisotropic( const in float alphaT, const in float alphaB, const in float dotTV, const in float dotBV, const in float dotTL, const in float dotBL, const in float dotNV, const in float dotNL ) {
		float gv = dotNL * length( vec3( alphaT * dotTV, alphaB * dotBV, dotNV ) );
		float gl = dotNV * length( vec3( alphaT * dotTL, alphaB * dotBL, dotNL ) );
		float v = 0.5 / ( gv + gl );
		return saturate(v);
	}
	float D_GGX_Anisotropic( const in float alphaT, const in float alphaB, const in float dotNH, const in float dotTH, const in float dotBH ) {
		float a2 = alphaT * alphaB;
		highp vec3 v = vec3( alphaB * dotTH, alphaT * dotBH, a2 * dotNH );
		highp float v2 = dot( v, v );
		float w2 = a2 / v2;
		return RECIPROCAL_PI * a2 * pow2 ( w2 );
	}
#endif
#ifdef USE_CLEARCOAT
	vec3 BRDF_GGX_Clearcoat( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material) {
		vec3 f0 = material.clearcoatF0;
		float f90 = material.clearcoatF90;
		float roughness = material.clearcoatRoughness;
		float alpha = pow2( roughness );
		vec3 halfDir = normalize( lightDir + viewDir );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float dotNH = saturate( dot( normal, halfDir ) );
		float dotVH = saturate( dot( viewDir, halfDir ) );
		vec3 F = F_Schlick( f0, f90, dotVH );
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
		return F * ( V * D );
	}
#endif
vec3 BRDF_GGX( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material ) {
	vec3 f0 = material.specularColor;
	float f90 = material.specularF90;
	float roughness = material.roughness;
	float alpha = pow2( roughness );
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( f0, f90, dotVH );
	#ifdef USE_IRIDESCENCE
		F = mix( F, material.iridescenceFresnel, material.iridescence );
	#endif
	#ifdef USE_ANISOTROPY
		float dotTL = dot( material.anisotropyT, lightDir );
		float dotTV = dot( material.anisotropyT, viewDir );
		float dotTH = dot( material.anisotropyT, halfDir );
		float dotBL = dot( material.anisotropyB, lightDir );
		float dotBV = dot( material.anisotropyB, viewDir );
		float dotBH = dot( material.anisotropyB, halfDir );
		float V = V_GGX_SmithCorrelated_Anisotropic( material.alphaT, alpha, dotTV, dotBV, dotTL, dotBL, dotNV, dotNL );
		float D = D_GGX_Anisotropic( material.alphaT, alpha, dotNH, dotTH, dotBH );
	#else
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
	#endif
	return F * ( V * D );
}
vec2 LTC_Uv( const in vec3 N, const in vec3 V, const in float roughness ) {
	const float LUT_SIZE = 64.0;
	const float LUT_SCALE = ( LUT_SIZE - 1.0 ) / LUT_SIZE;
	const float LUT_BIAS = 0.5 / LUT_SIZE;
	float dotNV = saturate( dot( N, V ) );
	vec2 uv = vec2( roughness, sqrt( 1.0 - dotNV ) );
	uv = uv * LUT_SCALE + LUT_BIAS;
	return uv;
}
float LTC_ClippedSphereFormFactor( const in vec3 f ) {
	float l = length( f );
	return max( ( l * l + f.z ) / ( l + 1.0 ), 0.0 );
}
vec3 LTC_EdgeVectorFormFactor( const in vec3 v1, const in vec3 v2 ) {
	float x = dot( v1, v2 );
	float y = abs( x );
	float a = 0.8543985 + ( 0.4965155 + 0.0145206 * y ) * y;
	float b = 3.4175940 + ( 4.1616724 + y ) * y;
	float v = a / b;
	float theta_sintheta = ( x > 0.0 ) ? v : 0.5 * inversesqrt( max( 1.0 - x * x, 1e-7 ) ) - v;
	return cross( v1, v2 ) * theta_sintheta;
}
vec3 LTC_Evaluate( const in vec3 N, const in vec3 V, const in vec3 P, const in mat3 mInv, const in vec3 rectCoords[ 4 ] ) {
	vec3 v1 = rectCoords[ 1 ] - rectCoords[ 0 ];
	vec3 v2 = rectCoords[ 3 ] - rectCoords[ 0 ];
	vec3 lightNormal = cross( v1, v2 );
	if( dot( lightNormal, P - rectCoords[ 0 ] ) < 0.0 ) return vec3( 0.0 );
	vec3 T1, T2;
	T1 = normalize( V - N * dot( V, N ) );
	T2 = - cross( N, T1 );
	mat3 mat = mInv * transposeMat3( mat3( T1, T2, N ) );
	vec3 coords[ 4 ];
	coords[ 0 ] = mat * ( rectCoords[ 0 ] - P );
	coords[ 1 ] = mat * ( rectCoords[ 1 ] - P );
	coords[ 2 ] = mat * ( rectCoords[ 2 ] - P );
	coords[ 3 ] = mat * ( rectCoords[ 3 ] - P );
	coords[ 0 ] = normalize( coords[ 0 ] );
	coords[ 1 ] = normalize( coords[ 1 ] );
	coords[ 2 ] = normalize( coords[ 2 ] );
	coords[ 3 ] = normalize( coords[ 3 ] );
	vec3 vectorFormFactor = vec3( 0.0 );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 0 ], coords[ 1 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 1 ], coords[ 2 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 2 ], coords[ 3 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 3 ], coords[ 0 ] );
	float result = LTC_ClippedSphereFormFactor( vectorFormFactor );
	return vec3( result );
}
#if defined( USE_SHEEN )
float D_Charlie( float roughness, float dotNH ) {
	float alpha = pow2( roughness );
	float invAlpha = 1.0 / alpha;
	float cos2h = dotNH * dotNH;
	float sin2h = max( 1.0 - cos2h, 0.0078125 );
	return ( 2.0 + invAlpha ) * pow( sin2h, invAlpha * 0.5 ) / ( 2.0 * PI );
}
float V_Neubelt( float dotNV, float dotNL ) {
	return saturate( 1.0 / ( 4.0 * ( dotNL + dotNV - dotNL * dotNV ) ) );
}
vec3 BRDF_Sheen( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, vec3 sheenColor, const in float sheenRoughness ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float D = D_Charlie( sheenRoughness, dotNH );
	float V = V_Neubelt( dotNV, dotNL );
	return sheenColor * ( D * V );
}
#endif
float IBLSheenBRDF( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	float r2 = roughness * roughness;
	float a = roughness < 0.25 ? -339.2 * r2 + 161.4 * roughness - 25.9 : -8.48 * r2 + 14.3 * roughness - 9.95;
	float b = roughness < 0.25 ? 44.0 * r2 - 23.7 * roughness + 3.26 : 1.97 * r2 - 3.27 * roughness + 0.72;
	float DG = exp( a * dotNV + b ) + ( roughness < 0.25 ? 0.0 : 0.1 * ( roughness - 0.25 ) );
	return saturate( DG * RECIPROCAL_PI );
}
vec2 DFGApprox( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	const vec4 c0 = vec4( - 1, - 0.0275, - 0.572, 0.022 );
	const vec4 c1 = vec4( 1, 0.0425, 1.04, - 0.04 );
	vec4 r = roughness * c0 + c1;
	float a004 = min( r.x * r.x, exp2( - 9.28 * dotNV ) ) * r.x + r.y;
	vec2 fab = vec2( - 1.04, 1.04 ) * a004 + r.zw;
	return fab;
}
vec3 EnvironmentBRDF( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness ) {
	vec2 fab = DFGApprox( normal, viewDir, roughness );
	return specularColor * fab.x + specularF90 * fab.y;
}
#ifdef USE_IRIDESCENCE
void computeMultiscatteringIridescence( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float iridescence, const in vec3 iridescenceF0, const in float roughness, inout vec3 singleScatter, inout vec3 multiScatter ) {
#else
void computeMultiscattering( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness, inout vec3 singleScatter, inout vec3 multiScatter ) {
#endif
	vec2 fab = DFGApprox( normal, viewDir, roughness );
	#ifdef USE_IRIDESCENCE
		vec3 Fr = mix( specularColor, iridescenceF0, iridescence );
	#else
		vec3 Fr = specularColor;
	#endif
	vec3 FssEss = Fr * fab.x + specularF90 * fab.y;
	float Ess = fab.x + fab.y;
	float Ems = 1.0 - Ess;
	vec3 Favg = Fr + ( 1.0 - Fr ) * 0.047619;	vec3 Fms = FssEss * Favg / ( 1.0 - Ems * Favg );
	singleScatter += FssEss;
	multiScatter += Fms * Ems;
}
#if NUM_RECT_AREA_LIGHTS > 0
	void RE_Direct_RectArea_Physical( const in RectAreaLight rectAreaLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
		vec3 normal = geometryNormal;
		vec3 viewDir = geometryViewDir;
		vec3 position = geometryPosition;
		vec3 lightPos = rectAreaLight.position;
		vec3 halfWidth = rectAreaLight.halfWidth;
		vec3 halfHeight = rectAreaLight.halfHeight;
		vec3 lightColor = rectAreaLight.color;
		float roughness = material.roughness;
		vec3 rectCoords[ 4 ];
		rectCoords[ 0 ] = lightPos + halfWidth - halfHeight;		rectCoords[ 1 ] = lightPos - halfWidth - halfHeight;
		rectCoords[ 2 ] = lightPos - halfWidth + halfHeight;
		rectCoords[ 3 ] = lightPos + halfWidth + halfHeight;
		vec2 uv = LTC_Uv( normal, viewDir, roughness );
		vec4 t1 = texture2D( ltc_1, uv );
		vec4 t2 = texture2D( ltc_2, uv );
		mat3 mInv = mat3(
			vec3( t1.x, 0, t1.y ),
			vec3(    0, 1,    0 ),
			vec3( t1.z, 0, t1.w )
		);
		vec3 fresnel = ( material.specularColor * t2.x + ( vec3( 1.0 ) - material.specularColor ) * t2.y );
		reflectedLight.directSpecular += lightColor * fresnel * LTC_Evaluate( normal, viewDir, position, mInv, rectCoords );
		reflectedLight.directDiffuse += lightColor * material.diffuseColor * LTC_Evaluate( normal, viewDir, position, mat3( 1.0 ), rectCoords );
	}
#endif
void RE_Direct_Physical( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	#ifdef USE_CLEARCOAT
		float dotNLcc = saturate( dot( geometryClearcoatNormal, directLight.direction ) );
		vec3 ccIrradiance = dotNLcc * directLight.color;
		clearcoatSpecularDirect += ccIrradiance * BRDF_GGX_Clearcoat( directLight.direction, geometryViewDir, geometryClearcoatNormal, material );
	#endif
	#ifdef USE_SHEEN
		sheenSpecularDirect += irradiance * BRDF_Sheen( directLight.direction, geometryViewDir, geometryNormal, material.sheenColor, material.sheenRoughness );
	#endif
	reflectedLight.directSpecular += irradiance * BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Physical( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectSpecular_Physical( const in vec3 radiance, const in vec3 irradiance, const in vec3 clearcoatRadiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
	#ifdef USE_CLEARCOAT
		clearcoatSpecularIndirect += clearcoatRadiance * EnvironmentBRDF( geometryClearcoatNormal, geometryViewDir, material.clearcoatF0, material.clearcoatF90, material.clearcoatRoughness );
	#endif
	#ifdef USE_SHEEN
		sheenSpecularIndirect += irradiance * material.sheenColor * IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
	#endif
	vec3 singleScattering = vec3( 0.0 );
	vec3 multiScattering = vec3( 0.0 );
	vec3 cosineWeightedIrradiance = irradiance * RECIPROCAL_PI;
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( geometryNormal, geometryViewDir, material.specularColor, material.specularF90, material.iridescence, material.iridescenceFresnel, material.roughness, singleScattering, multiScattering );
	#else
		computeMultiscattering( geometryNormal, geometryViewDir, material.specularColor, material.specularF90, material.roughness, singleScattering, multiScattering );
	#endif
	vec3 totalScattering = singleScattering + multiScattering;
	vec3 diffuse = material.diffuseColor * ( 1.0 - max( max( totalScattering.r, totalScattering.g ), totalScattering.b ) );
	reflectedLight.indirectSpecular += radiance * singleScattering;
	reflectedLight.indirectSpecular += multiScattering * cosineWeightedIrradiance;
	reflectedLight.indirectDiffuse += diffuse * cosineWeightedIrradiance;
}
#define RE_Direct				RE_Direct_Physical
#define RE_Direct_RectArea		RE_Direct_RectArea_Physical
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Physical
#define RE_IndirectSpecular		RE_IndirectSpecular_Physical
float computeSpecularOcclusion( const in float dotNV, const in float ambientOcclusion, const in float roughness ) {
	return saturate( pow( dotNV + ambientOcclusion, exp2( - 16.0 * roughness - 1.0 ) ) - 1.0 + ambientOcclusion );
}`,Su=`
vec3 geometryPosition = - vViewPosition;
vec3 geometryNormal = normal;
vec3 geometryViewDir = ( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition );
vec3 geometryClearcoatNormal = vec3( 0.0 );
#ifdef USE_CLEARCOAT
	geometryClearcoatNormal = clearcoatNormal;
#endif
#ifdef USE_IRIDESCENCE
	float dotNVi = saturate( dot( normal, geometryViewDir ) );
	if ( material.iridescenceThickness == 0.0 ) {
		material.iridescence = 0.0;
	} else {
		material.iridescence = saturate( material.iridescence );
	}
	if ( material.iridescence > 0.0 ) {
		material.iridescenceFresnel = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.specularColor );
		material.iridescenceF0 = Schlick_to_F0( material.iridescenceFresnel, 1.0, dotNVi );
	}
#endif
IncidentLight directLight;
#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )
	PointLight pointLight;
	#if defined( USE_SHADOWMAP ) && NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
		pointLight = pointLights[ i ];
		getPointLightInfo( pointLight, geometryPosition, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_POINT_LIGHT_SHADOWS )
		pointLightShadow = pointLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow( pointShadowMap[ i ], pointLightShadow.shadowMapSize, pointLightShadow.shadowIntensity, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ i ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )
	SpotLight spotLight;
	vec4 spotColor;
	vec3 spotLightCoord;
	bool inSpotLightMap;
	#if defined( USE_SHADOWMAP ) && NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHTS; i ++ ) {
		spotLight = spotLights[ i ];
		getSpotLightInfo( spotLight, geometryPosition, directLight );
		#if ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#define SPOT_LIGHT_MAP_INDEX UNROLLED_LOOP_INDEX
		#elif ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		#define SPOT_LIGHT_MAP_INDEX NUM_SPOT_LIGHT_MAPS
		#else
		#define SPOT_LIGHT_MAP_INDEX ( UNROLLED_LOOP_INDEX - NUM_SPOT_LIGHT_SHADOWS + NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#endif
		#if ( SPOT_LIGHT_MAP_INDEX < NUM_SPOT_LIGHT_MAPS )
			spotLightCoord = vSpotLightCoord[ i ].xyz / vSpotLightCoord[ i ].w;
			inSpotLightMap = all( lessThan( abs( spotLightCoord * 2. - 1. ), vec3( 1.0 ) ) );
			spotColor = texture2D( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], spotLightCoord.xy );
			directLight.color = inSpotLightMap ? directLight.color * spotColor.rgb : directLight.color;
		#endif
		#undef SPOT_LIGHT_MAP_INDEX
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		spotLightShadow = spotLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowIntensity, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
	DirectionalLight directionalLight;
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
		directionalLight = directionalLights[ i ];
		getDirectionalLightInfo( directionalLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
		directionalLightShadow = directionalLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_RECT_AREA_LIGHTS > 0 ) && defined( RE_Direct_RectArea )
	RectAreaLight rectAreaLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_RECT_AREA_LIGHTS; i ++ ) {
		rectAreaLight = rectAreaLights[ i ];
		RE_Direct_RectArea( rectAreaLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if defined( RE_IndirectDiffuse )
	vec3 iblIrradiance = vec3( 0.0 );
	vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );
	#if defined( USE_LIGHT_PROBES )
		irradiance += getLightProbeIrradiance( lightProbe, geometryNormal );
	#endif
	#if ( NUM_HEMI_LIGHTS > 0 )
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
			irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );
		}
		#pragma unroll_loop_end
	#endif
#endif
#if defined( RE_IndirectSpecular )
	vec3 radiance = vec3( 0.0 );
	vec3 clearcoatRadiance = vec3( 0.0 );
#endif`,vu=`#if defined( RE_IndirectDiffuse )
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;
		irradiance += lightMapIrradiance;
	#endif
	#if defined( USE_ENVMAP ) && defined( STANDARD ) && defined( ENVMAP_TYPE_CUBE_UV )
		iblIrradiance += getIBLIrradiance( geometryNormal );
	#endif
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
	#ifdef USE_ANISOTROPY
		radiance += getIBLAnisotropyRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
	#else
		radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
	#endif
	#ifdef USE_CLEARCOAT
		clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );
	#endif
#endif`,wu=`#if defined( RE_IndirectDiffuse )
	RE_IndirectDiffuse( irradiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
#if defined( RE_IndirectSpecular )
	RE_IndirectSpecular( radiance, iblIrradiance, clearcoatRadiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif`,_u=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	gl_FragDepth = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth ) * logDepthBufFC * 0.5;
#endif`,Du=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	uniform float logDepthBufFC;
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,Qu=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,Tu=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	vFragDepth = 1.0 + gl_Position.w;
	vIsPerspective = float( isPerspectiveMatrix( projectionMatrix ) );
#endif`,Ru=`#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#ifdef DECODE_VIDEO_TEXTURE
		sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
	#endif
	diffuseColor *= sampledDiffuseColor;
#endif`,Fu=`#ifdef USE_MAP
	uniform sampler2D map;
#endif`,Uu=`#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
	#if defined( USE_POINTS_UV )
		vec2 uv = vUv;
	#else
		vec2 uv = ( uvTransform * vec3( gl_PointCoord.x, 1.0 - gl_PointCoord.y, 1 ) ).xy;
	#endif
#endif
#ifdef USE_MAP
	diffuseColor *= texture2D( map, uv );
#endif
#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, uv ).g;
#endif`,Nu=`#if defined( USE_POINTS_UV )
	varying vec2 vUv;
#else
	#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
		uniform mat3 uvTransform;
	#endif
#endif
#ifdef USE_MAP
	uniform sampler2D map;
#endif
#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,Pu=`float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
	vec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );
	metalnessFactor *= texelMetalness.b;
#endif`,ku=`#ifdef USE_METALNESSMAP
	uniform sampler2D metalnessMap;
#endif`,Lu=`#ifdef USE_INSTANCING_MORPH
	float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	float morphTargetBaseInfluence = texelFetch( morphTexture, ivec2( 0, gl_InstanceID ), 0 ).r;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		morphTargetInfluences[i] =  texelFetch( morphTexture, ivec2( i + 1, gl_InstanceID ), 0 ).r;
	}
#endif`,Ou=`#if defined( USE_MORPHCOLORS )
	vColor *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		#if defined( USE_COLOR_ALPHA )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ) * morphTargetInfluences[ i ];
		#elif defined( USE_COLOR )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ).rgb * morphTargetInfluences[ i ];
		#endif
	}
#endif`,Gu=`#ifdef USE_MORPHNORMALS
	objectNormal *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) objectNormal += getMorph( gl_VertexID, i, 1 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,Hu=`#ifdef USE_MORPHTARGETS
	#ifndef USE_INSTANCING_MORPH
		uniform float morphTargetBaseInfluence;
		uniform float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	#endif
	uniform sampler2DArray morphTargetsTexture;
	uniform ivec2 morphTargetsTextureSize;
	vec4 getMorph( const in int vertexIndex, const in int morphTargetIndex, const in int offset ) {
		int texelIndex = vertexIndex * MORPHTARGETS_TEXTURE_STRIDE + offset;
		int y = texelIndex / morphTargetsTextureSize.x;
		int x = texelIndex - y * morphTargetsTextureSize.x;
		ivec3 morphUV = ivec3( x, y, morphTargetIndex );
		return texelFetch( morphTargetsTexture, morphUV, 0 );
	}
#endif`,zu=`#ifdef USE_MORPHTARGETS
	transformed *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) transformed += getMorph( gl_VertexID, i, 0 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,Vu=`float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
#ifdef FLAT_SHADED
	vec3 fdx = dFdx( vViewPosition );
	vec3 fdy = dFdy( vViewPosition );
	vec3 normal = normalize( cross( fdx, fdy ) );
#else
	vec3 normal = normalize( vNormal );
	#ifdef DOUBLE_SIDED
		normal *= faceDirection;
	#endif
#endif
#if defined( USE_NORMALMAP_TANGENTSPACE ) || defined( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY )
	#ifdef USE_TANGENT
		mat3 tbn = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn = getTangentFrame( - vViewPosition, normal,
		#if defined( USE_NORMALMAP )
			vNormalMapUv
		#elif defined( USE_CLEARCOAT_NORMALMAP )
			vClearcoatNormalMapUv
		#else
			vUv
		#endif
		);
	#endif
	#if defined( DOUBLE_SIDED ) && ! defined( FLAT_SHADED )
		tbn[0] *= faceDirection;
		tbn[1] *= faceDirection;
	#endif
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	#ifdef USE_TANGENT
		mat3 tbn2 = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn2 = getTangentFrame( - vViewPosition, normal, vClearcoatNormalMapUv );
	#endif
	#if defined( DOUBLE_SIDED ) && ! defined( FLAT_SHADED )
		tbn2[0] *= faceDirection;
		tbn2[1] *= faceDirection;
	#endif
#endif
vec3 nonPerturbedNormal = normal;`,qu=`#ifdef USE_NORMALMAP_OBJECTSPACE
	normal = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#ifdef FLIP_SIDED
		normal = - normal;
	#endif
	#ifdef DOUBLE_SIDED
		normal = normal * faceDirection;
	#endif
	normal = normalize( normalMatrix * normal );
#elif defined( USE_NORMALMAP_TANGENTSPACE )
	vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	mapN.xy *= normalScale;
	normal = normalize( tbn * mapN );
#elif defined( USE_BUMPMAP )
	normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), faceDirection );
#endif`,ju=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,Wu=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,Ku=`#ifndef FLAT_SHADED
	vNormal = normalize( transformedNormal );
	#ifdef USE_TANGENT
		vTangent = normalize( transformedTangent );
		vBitangent = normalize( cross( vNormal, vTangent ) * tangent.w );
	#endif
#endif`,Ju=`#ifdef USE_NORMALMAP
	uniform sampler2D normalMap;
	uniform vec2 normalScale;
#endif
#ifdef USE_NORMALMAP_OBJECTSPACE
	uniform mat3 normalMatrix;
#endif
#if ! defined ( USE_TANGENT ) && ( defined ( USE_NORMALMAP_TANGENTSPACE ) || defined ( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY ) )
	mat3 getTangentFrame( vec3 eye_pos, vec3 surf_norm, vec2 uv ) {
		vec3 q0 = dFdx( eye_pos.xyz );
		vec3 q1 = dFdy( eye_pos.xyz );
		vec2 st0 = dFdx( uv.st );
		vec2 st1 = dFdy( uv.st );
		vec3 N = surf_norm;
		vec3 q1perp = cross( q1, N );
		vec3 q0perp = cross( N, q0 );
		vec3 T = q1perp * st0.x + q0perp * st1.x;
		vec3 B = q1perp * st0.y + q0perp * st1.y;
		float det = max( dot( T, T ), dot( B, B ) );
		float scale = ( det == 0.0 ) ? 0.0 : inversesqrt( det );
		return mat3( T * scale, B * scale, N );
	}
#endif`,Yu=`#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal = nonPerturbedNormal;
#endif`,Xu=`#ifdef USE_CLEARCOAT_NORMALMAP
	vec3 clearcoatMapN = texture2D( clearcoatNormalMap, vClearcoatNormalMapUv ).xyz * 2.0 - 1.0;
	clearcoatMapN.xy *= clearcoatNormalScale;
	clearcoatNormal = normalize( tbn2 * clearcoatMapN );
#endif`,Zu=`#ifdef USE_CLEARCOATMAP
	uniform sampler2D clearcoatMap;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform sampler2D clearcoatNormalMap;
	uniform vec2 clearcoatNormalScale;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform sampler2D clearcoatRoughnessMap;
#endif`,$u=`#ifdef USE_IRIDESCENCEMAP
	uniform sampler2D iridescenceMap;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform sampler2D iridescenceThicknessMap;
#endif`,eg=`#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`,tg=`vec3 packNormalToRGB( const in vec3 normal ) {
	return normalize( normal ) * 0.5 + 0.5;
}
vec3 unpackRGBToNormal( const in vec3 rgb ) {
	return 2.0 * rgb.xyz - 1.0;
}
const float PackUpscale = 256. / 255.;const float UnpackDownscale = 255. / 256.;const float ShiftRight8 = 1. / 256.;
const float Inv255 = 1. / 255.;
const vec4 PackFactors = vec4( 1.0, 256.0, 256.0 * 256.0, 256.0 * 256.0 * 256.0 );
const vec2 UnpackFactors2 = vec2( UnpackDownscale, 1.0 / PackFactors.g );
const vec3 UnpackFactors3 = vec3( UnpackDownscale / PackFactors.rg, 1.0 / PackFactors.b );
const vec4 UnpackFactors4 = vec4( UnpackDownscale / PackFactors.rgb, 1.0 / PackFactors.a );
vec4 packDepthToRGBA( const in float v ) {
	if( v <= 0.0 )
		return vec4( 0., 0., 0., 0. );
	if( v >= 1.0 )
		return vec4( 1., 1., 1., 1. );
	float vuf;
	float af = modf( v * PackFactors.a, vuf );
	float bf = modf( vuf * ShiftRight8, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec4( vuf * Inv255, gf * PackUpscale, bf * PackUpscale, af );
}
vec3 packDepthToRGB( const in float v ) {
	if( v <= 0.0 )
		return vec3( 0., 0., 0. );
	if( v >= 1.0 )
		return vec3( 1., 1., 1. );
	float vuf;
	float bf = modf( v * PackFactors.b, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec3( vuf * Inv255, gf * PackUpscale, bf );
}
vec2 packDepthToRG( const in float v ) {
	if( v <= 0.0 )
		return vec2( 0., 0. );
	if( v >= 1.0 )
		return vec2( 1., 1. );
	float vuf;
	float gf = modf( v * 256., vuf );
	return vec2( vuf * Inv255, gf );
}
float unpackRGBAToDepth( const in vec4 v ) {
	return dot( v, UnpackFactors4 );
}
float unpackRGBToDepth( const in vec3 v ) {
	return dot( v, UnpackFactors3 );
}
float unpackRGToDepth( const in vec2 v ) {
	return v.r * UnpackFactors2.r + v.g * UnpackFactors2.g;
}
vec4 pack2HalfToRGBA( const in vec2 v ) {
	vec4 r = vec4( v.x, fract( v.x * 255.0 ), v.y, fract( v.y * 255.0 ) );
	return vec4( r.x - r.y / 255.0, r.y, r.z - r.w / 255.0, r.w );
}
vec2 unpackRGBATo2Half( const in vec4 v ) {
	return vec2( v.x + ( v.y / 255.0 ), v.z + ( v.w / 255.0 ) );
}
float viewZToOrthographicDepth( const in float viewZ, const in float near, const in float far ) {
	return ( viewZ + near ) / ( near - far );
}
float orthographicDepthToViewZ( const in float depth, const in float near, const in float far ) {
	return depth * ( near - far ) - near;
}
float viewZToPerspectiveDepth( const in float viewZ, const in float near, const in float far ) {
	return ( ( near + viewZ ) * far ) / ( ( far - near ) * viewZ );
}
float perspectiveDepthToViewZ( const in float depth, const in float near, const in float far ) {
	return ( near * far ) / ( ( far - near ) * depth - far );
}`,ig=`#ifdef PREMULTIPLIED_ALPHA
	gl_FragColor.rgb *= gl_FragColor.a;
#endif`,ng=`vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
	mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`,ag=`#ifdef DITHERING
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
#endif`,sg=`#ifdef DITHERING
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
#endif`,rg=`float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
	roughnessFactor *= texelRoughness.g;
#endif`,Ag=`#ifdef USE_ROUGHNESSMAP
	uniform sampler2D roughnessMap;
#endif`,og=`#if NUM_SPOT_LIGHT_COORDS > 0
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#if NUM_SPOT_LIGHT_MAPS > 0
	uniform sampler2D spotLightMap[ NUM_SPOT_LIGHT_MAPS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		uniform sampler2D spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform sampler2D pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
	float texture2DCompare( sampler2D depths, vec2 uv, float compare ) {
		float depth = unpackRGBAToDepth( texture2D( depths, uv ) );
		#ifdef USE_REVERSED_DEPTH_BUFFER
			return step( depth, compare );
		#else
			return step( compare, depth );
		#endif
	}
	vec2 texture2DDistribution( sampler2D shadow, vec2 uv ) {
		return unpackRGBATo2Half( texture2D( shadow, uv ) );
	}
	float VSMShadow( sampler2D shadow, vec2 uv, float compare ) {
		float occlusion = 1.0;
		vec2 distribution = texture2DDistribution( shadow, uv );
		#ifdef USE_REVERSED_DEPTH_BUFFER
			float hard_shadow = step( distribution.x, compare );
		#else
			float hard_shadow = step( compare, distribution.x );
		#endif
		if ( hard_shadow != 1.0 ) {
			float distance = compare - distribution.x;
			float variance = max( 0.00000, distribution.y * distribution.y );
			float softness_probability = variance / (variance + distance * distance );			softness_probability = clamp( ( softness_probability - 0.3 ) / ( 0.95 - 0.3 ), 0.0, 1.0 );			occlusion = clamp( max( hard_shadow, softness_probability ), 0.0, 1.0 );
		}
		return occlusion;
	}
	float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
		float shadow = 1.0;
		shadowCoord.xyz /= shadowCoord.w;
		shadowCoord.z += shadowBias;
		bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
		bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
		if ( frustumTest ) {
		#if defined( SHADOWMAP_TYPE_PCF )
			vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
			float dx0 = - texelSize.x * shadowRadius;
			float dy0 = - texelSize.y * shadowRadius;
			float dx1 = + texelSize.x * shadowRadius;
			float dy1 = + texelSize.y * shadowRadius;
			float dx2 = dx0 / 2.0;
			float dy2 = dy0 / 2.0;
			float dx3 = dx1 / 2.0;
			float dy3 = dy1 / 2.0;
			shadow = (
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, dy1 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy1 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, dy1 ), shadowCoord.z )
			) * ( 1.0 / 17.0 );
		#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
			vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
			float dx = texelSize.x;
			float dy = texelSize.y;
			vec2 uv = shadowCoord.xy;
			vec2 f = fract( uv * shadowMapSize + 0.5 );
			uv -= f * texelSize;
			shadow = (
				texture2DCompare( shadowMap, uv, shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + vec2( dx, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + vec2( 0.0, dy ), shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + texelSize, shadowCoord.z ) +
				mix( texture2DCompare( shadowMap, uv + vec2( -dx, 0.0 ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, 0.0 ), shadowCoord.z ),
					 f.x ) +
				mix( texture2DCompare( shadowMap, uv + vec2( -dx, dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, dy ), shadowCoord.z ),
					 f.x ) +
				mix( texture2DCompare( shadowMap, uv + vec2( 0.0, -dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 0.0, 2.0 * dy ), shadowCoord.z ),
					 f.y ) +
				mix( texture2DCompare( shadowMap, uv + vec2( dx, -dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( dx, 2.0 * dy ), shadowCoord.z ),
					 f.y ) +
				mix( mix( texture2DCompare( shadowMap, uv + vec2( -dx, -dy ), shadowCoord.z ),
						  texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, -dy ), shadowCoord.z ),
						  f.x ),
					 mix( texture2DCompare( shadowMap, uv + vec2( -dx, 2.0 * dy ), shadowCoord.z ),
						  texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, 2.0 * dy ), shadowCoord.z ),
						  f.x ),
					 f.y )
			) * ( 1.0 / 9.0 );
		#elif defined( SHADOWMAP_TYPE_VSM )
			shadow = VSMShadow( shadowMap, shadowCoord.xy, shadowCoord.z );
		#else
			shadow = texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z );
		#endif
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	vec2 cubeToUV( vec3 v, float texelSizeY ) {
		vec3 absV = abs( v );
		float scaleToCube = 1.0 / max( absV.x, max( absV.y, absV.z ) );
		absV *= scaleToCube;
		v *= scaleToCube * ( 1.0 - 2.0 * texelSizeY );
		vec2 planar = v.xy;
		float almostATexel = 1.5 * texelSizeY;
		float almostOne = 1.0 - almostATexel;
		if ( absV.z >= almostOne ) {
			if ( v.z > 0.0 )
				planar.x = 4.0 - v.x;
		} else if ( absV.x >= almostOne ) {
			float signX = sign( v.x );
			planar.x = v.z * signX + 2.0 * signX;
		} else if ( absV.y >= almostOne ) {
			float signY = sign( v.y );
			planar.x = v.x + 2.0 * signY + 2.0;
			planar.y = v.z * signY - 2.0;
		}
		return vec2( 0.125, 0.25 ) * planar + vec2( 0.375, 0.75 );
	}
	float getPointShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		
		float lightToPositionLength = length( lightToPosition );
		if ( lightToPositionLength - shadowCameraFar <= 0.0 && lightToPositionLength - shadowCameraNear >= 0.0 ) {
			float dp = ( lightToPositionLength - shadowCameraNear ) / ( shadowCameraFar - shadowCameraNear );			dp += shadowBias;
			vec3 bd3D = normalize( lightToPosition );
			vec2 texelSize = vec2( 1.0 ) / ( shadowMapSize * vec2( 4.0, 2.0 ) );
			#if defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_PCF_SOFT ) || defined( SHADOWMAP_TYPE_VSM )
				vec2 offset = vec2( - 1, 1 ) * shadowRadius * texelSize.y;
				shadow = (
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xyy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yyy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xyx, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yyx, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xxy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yxy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xxx, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yxx, texelSize.y ), dp )
				) * ( 1.0 / 9.0 );
			#else
				shadow = texture2DCompare( shadowMap, cubeToUV( bd3D, texelSize.y ), dp );
			#endif
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
#endif`,cg=`#if NUM_SPOT_LIGHT_COORDS > 0
	uniform mat4 spotLightMatrix[ NUM_SPOT_LIGHT_COORDS ];
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform mat4 pointShadowMatrix[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
#endif`,hg=`#if ( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 ) ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
	vec3 shadowWorldNormal = inverseTransformDirection( transformedNormal, viewMatrix );
	vec4 shadowWorldPosition;
#endif
#if defined( USE_SHADOWMAP )
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias, 0 );
			vDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * pointLightShadows[ i ].shadowNormalBias, 0 );
			vPointShadowCoord[ i ] = pointShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
#endif
#if NUM_SPOT_LIGHT_COORDS > 0
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_COORDS; i ++ ) {
		shadowWorldPosition = worldPosition;
		#if ( defined( USE_SHADOWMAP ) && UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
			shadowWorldPosition.xyz += shadowWorldNormal * spotLightShadows[ i ].shadowNormalBias;
		#endif
		vSpotLightCoord[ i ] = spotLightMatrix[ i ] * shadowWorldPosition;
	}
	#pragma unroll_loop_end
#endif`,lg=`float getShadowMask() {
	float shadow = 1.0;
	#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
		directionalLight = directionalLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( directionalShadowMap[ i ], directionalLight.shadowMapSize, directionalLight.shadowIntensity, directionalLight.shadowBias, directionalLight.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_SHADOWS; i ++ ) {
		spotLight = spotLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( spotShadowMap[ i ], spotLight.shadowMapSize, spotLight.shadowIntensity, spotLight.shadowBias, spotLight.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
		pointLight = pointLightShadows[ i ];
		shadow *= receiveShadow ? getPointShadow( pointShadowMap[ i ], pointLight.shadowMapSize, pointLight.shadowIntensity, pointLight.shadowBias, pointLight.shadowRadius, vPointShadowCoord[ i ], pointLight.shadowCameraNear, pointLight.shadowCameraFar ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#endif
	return shadow;
}`,dg=`#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
#endif`,fg=`#ifdef USE_SKINNING
	uniform mat4 bindMatrix;
	uniform mat4 bindMatrixInverse;
	uniform highp sampler2D boneTexture;
	mat4 getBoneMatrix( const in float i ) {
		int size = textureSize( boneTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( boneTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( boneTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( boneTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( boneTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
#endif`,ug=`#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	vec4 skinned = vec4( 0.0 );
	skinned += boneMatX * skinVertex * skinWeight.x;
	skinned += boneMatY * skinVertex * skinWeight.y;
	skinned += boneMatZ * skinVertex * skinWeight.z;
	skinned += boneMatW * skinVertex * skinWeight.w;
	transformed = ( bindMatrixInverse * skinned ).xyz;
#endif`,gg=`#ifdef USE_SKINNING
	mat4 skinMatrix = mat4( 0.0 );
	skinMatrix += skinWeight.x * boneMatX;
	skinMatrix += skinWeight.y * boneMatY;
	skinMatrix += skinWeight.z * boneMatZ;
	skinMatrix += skinWeight.w * boneMatW;
	skinMatrix = bindMatrixInverse * skinMatrix * bindMatrix;
	objectNormal = vec4( skinMatrix * vec4( objectNormal, 0.0 ) ).xyz;
	#ifdef USE_TANGENT
		objectTangent = vec4( skinMatrix * vec4( objectTangent, 0.0 ) ).xyz;
	#endif
#endif`,pg=`float specularStrength;
#ifdef USE_SPECULARMAP
	vec4 texelSpecular = texture2D( specularMap, vSpecularMapUv );
	specularStrength = texelSpecular.r;
#else
	specularStrength = 1.0;
#endif`,mg=`#ifdef USE_SPECULARMAP
	uniform sampler2D specularMap;
#endif`,bg=`#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif`,Ig=`#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
uniform float toneMappingExposure;
vec3 LinearToneMapping( vec3 color ) {
	return saturate( toneMappingExposure * color );
}
vec3 ReinhardToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	return saturate( color / ( vec3( 1.0 ) + color ) );
}
vec3 CineonToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	color = max( vec3( 0.0 ), color - 0.004 );
	return pow( ( color * ( 6.2 * color + 0.5 ) ) / ( color * ( 6.2 * color + 1.7 ) + 0.06 ), vec3( 2.2 ) );
}
vec3 RRTAndODTFit( vec3 v ) {
	vec3 a = v * ( v + 0.0245786 ) - 0.000090537;
	vec3 b = v * ( 0.983729 * v + 0.4329510 ) + 0.238081;
	return a / b;
}
vec3 ACESFilmicToneMapping( vec3 color ) {
	const mat3 ACESInputMat = mat3(
		vec3( 0.59719, 0.07600, 0.02840 ),		vec3( 0.35458, 0.90834, 0.13383 ),
		vec3( 0.04823, 0.01566, 0.83777 )
	);
	const mat3 ACESOutputMat = mat3(
		vec3(  1.60475, -0.10208, -0.00327 ),		vec3( -0.53108,  1.10813, -0.07276 ),
		vec3( -0.07367, -0.00605,  1.07602 )
	);
	color *= toneMappingExposure / 0.6;
	color = ACESInputMat * color;
	color = RRTAndODTFit( color );
	color = ACESOutputMat * color;
	return saturate( color );
}
const mat3 LINEAR_REC2020_TO_LINEAR_SRGB = mat3(
	vec3( 1.6605, - 0.1246, - 0.0182 ),
	vec3( - 0.5876, 1.1329, - 0.1006 ),
	vec3( - 0.0728, - 0.0083, 1.1187 )
);
const mat3 LINEAR_SRGB_TO_LINEAR_REC2020 = mat3(
	vec3( 0.6274, 0.0691, 0.0164 ),
	vec3( 0.3293, 0.9195, 0.0880 ),
	vec3( 0.0433, 0.0113, 0.8956 )
);
vec3 agxDefaultContrastApprox( vec3 x ) {
	vec3 x2 = x * x;
	vec3 x4 = x2 * x2;
	return + 15.5 * x4 * x2
		- 40.14 * x4 * x
		+ 31.96 * x4
		- 6.868 * x2 * x
		+ 0.4298 * x2
		+ 0.1191 * x
		- 0.00232;
}
vec3 AgXToneMapping( vec3 color ) {
	const mat3 AgXInsetMatrix = mat3(
		vec3( 0.856627153315983, 0.137318972929847, 0.11189821299995 ),
		vec3( 0.0951212405381588, 0.761241990602591, 0.0767994186031903 ),
		vec3( 0.0482516061458583, 0.101439036467562, 0.811302368396859 )
	);
	const mat3 AgXOutsetMatrix = mat3(
		vec3( 1.1271005818144368, - 0.1413297634984383, - 0.14132976349843826 ),
		vec3( - 0.11060664309660323, 1.157823702216272, - 0.11060664309660294 ),
		vec3( - 0.016493938717834573, - 0.016493938717834257, 1.2519364065950405 )
	);
	const float AgxMinEv = - 12.47393;	const float AgxMaxEv = 4.026069;
	color *= toneMappingExposure;
	color = LINEAR_SRGB_TO_LINEAR_REC2020 * color;
	color = AgXInsetMatrix * color;
	color = max( color, 1e-10 );	color = log2( color );
	color = ( color - AgxMinEv ) / ( AgxMaxEv - AgxMinEv );
	color = clamp( color, 0.0, 1.0 );
	color = agxDefaultContrastApprox( color );
	color = AgXOutsetMatrix * color;
	color = pow( max( vec3( 0.0 ), color ), vec3( 2.2 ) );
	color = LINEAR_REC2020_TO_LINEAR_SRGB * color;
	color = clamp( color, 0.0, 1.0 );
	return color;
}
vec3 NeutralToneMapping( vec3 color ) {
	const float StartCompression = 0.8 - 0.04;
	const float Desaturation = 0.15;
	color *= toneMappingExposure;
	float x = min( color.r, min( color.g, color.b ) );
	float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
	color -= offset;
	float peak = max( color.r, max( color.g, color.b ) );
	if ( peak < StartCompression ) return color;
	float d = 1. - StartCompression;
	float newPeak = 1. - d * d / ( peak + d - StartCompression );
	color *= newPeak / peak;
	float g = 1. - 1. / ( Desaturation * ( peak - newPeak ) + 1. );
	return mix( color, vec3( newPeak ), g );
}
vec3 CustomToneMapping( vec3 color ) { return color; }`,Eg=`#ifdef USE_TRANSMISSION
	material.transmission = transmission;
	material.transmissionAlpha = 1.0;
	material.thickness = thickness;
	material.attenuationDistance = attenuationDistance;
	material.attenuationColor = attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		material.transmission *= texture2D( transmissionMap, vTransmissionMapUv ).r;
	#endif
	#ifdef USE_THICKNESSMAP
		material.thickness *= texture2D( thicknessMap, vThicknessMapUv ).g;
	#endif
	vec3 pos = vWorldPosition;
	vec3 v = normalize( cameraPosition - pos );
	vec3 n = inverseTransformDirection( normal, viewMatrix );
	vec4 transmitted = getIBLVolumeRefraction(
		n, v, material.roughness, material.diffuseColor, material.specularColor, material.specularF90,
		pos, modelMatrix, viewMatrix, projectionMatrix, material.dispersion, material.ior, material.thickness,
		material.attenuationColor, material.attenuationDistance );
	material.transmissionAlpha = mix( material.transmissionAlpha, transmitted.a, material.transmission );
	totalDiffuse = mix( totalDiffuse, transmitted.rgb, material.transmission );
#endif`,Cg=`#ifdef USE_TRANSMISSION
	uniform float transmission;
	uniform float thickness;
	uniform float attenuationDistance;
	uniform vec3 attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		uniform sampler2D transmissionMap;
	#endif
	#ifdef USE_THICKNESSMAP
		uniform sampler2D thicknessMap;
	#endif
	uniform vec2 transmissionSamplerSize;
	uniform sampler2D transmissionSamplerMap;
	uniform mat4 modelMatrix;
	uniform mat4 projectionMatrix;
	varying vec3 vWorldPosition;
	float w0( float a ) {
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - a + 3.0 ) - 3.0 ) + 1.0 );
	}
	float w1( float a ) {
		return ( 1.0 / 6.0 ) * ( a *  a * ( 3.0 * a - 6.0 ) + 4.0 );
	}
	float w2( float a ){
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - 3.0 * a + 3.0 ) + 3.0 ) + 1.0 );
	}
	float w3( float a ) {
		return ( 1.0 / 6.0 ) * ( a * a * a );
	}
	float g0( float a ) {
		return w0( a ) + w1( a );
	}
	float g1( float a ) {
		return w2( a ) + w3( a );
	}
	float h0( float a ) {
		return - 1.0 + w1( a ) / ( w0( a ) + w1( a ) );
	}
	float h1( float a ) {
		return 1.0 + w3( a ) / ( w2( a ) + w3( a ) );
	}
	vec4 bicubic( sampler2D tex, vec2 uv, vec4 texelSize, float lod ) {
		uv = uv * texelSize.zw + 0.5;
		vec2 iuv = floor( uv );
		vec2 fuv = fract( uv );
		float g0x = g0( fuv.x );
		float g1x = g1( fuv.x );
		float h0x = h0( fuv.x );
		float h1x = h1( fuv.x );
		float h0y = h0( fuv.y );
		float h1y = h1( fuv.y );
		vec2 p0 = ( vec2( iuv.x + h0x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p1 = ( vec2( iuv.x + h1x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p2 = ( vec2( iuv.x + h0x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		vec2 p3 = ( vec2( iuv.x + h1x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		return g0( fuv.y ) * ( g0x * textureLod( tex, p0, lod ) + g1x * textureLod( tex, p1, lod ) ) +
			g1( fuv.y ) * ( g0x * textureLod( tex, p2, lod ) + g1x * textureLod( tex, p3, lod ) );
	}
	vec4 textureBicubic( sampler2D sampler, vec2 uv, float lod ) {
		vec2 fLodSize = vec2( textureSize( sampler, int( lod ) ) );
		vec2 cLodSize = vec2( textureSize( sampler, int( lod + 1.0 ) ) );
		vec2 fLodSizeInv = 1.0 / fLodSize;
		vec2 cLodSizeInv = 1.0 / cLodSize;
		vec4 fSample = bicubic( sampler, uv, vec4( fLodSizeInv, fLodSize ), floor( lod ) );
		vec4 cSample = bicubic( sampler, uv, vec4( cLodSizeInv, cLodSize ), ceil( lod ) );
		return mix( fSample, cSample, fract( lod ) );
	}
	vec3 getVolumeTransmissionRay( const in vec3 n, const in vec3 v, const in float thickness, const in float ior, const in mat4 modelMatrix ) {
		vec3 refractionVector = refract( - v, normalize( n ), 1.0 / ior );
		vec3 modelScale;
		modelScale.x = length( vec3( modelMatrix[ 0 ].xyz ) );
		modelScale.y = length( vec3( modelMatrix[ 1 ].xyz ) );
		modelScale.z = length( vec3( modelMatrix[ 2 ].xyz ) );
		return normalize( refractionVector ) * thickness * modelScale;
	}
	float applyIorToRoughness( const in float roughness, const in float ior ) {
		return roughness * clamp( ior * 2.0 - 2.0, 0.0, 1.0 );
	}
	vec4 getTransmissionSample( const in vec2 fragCoord, const in float roughness, const in float ior ) {
		float lod = log2( transmissionSamplerSize.x ) * applyIorToRoughness( roughness, ior );
		return textureBicubic( transmissionSamplerMap, fragCoord.xy, lod );
	}
	vec3 volumeAttenuation( const in float transmissionDistance, const in vec3 attenuationColor, const in float attenuationDistance ) {
		if ( isinf( attenuationDistance ) ) {
			return vec3( 1.0 );
		} else {
			vec3 attenuationCoefficient = -log( attenuationColor ) / attenuationDistance;
			vec3 transmittance = exp( - attenuationCoefficient * transmissionDistance );			return transmittance;
		}
	}
	vec4 getIBLVolumeRefraction( const in vec3 n, const in vec3 v, const in float roughness, const in vec3 diffuseColor,
		const in vec3 specularColor, const in float specularF90, const in vec3 position, const in mat4 modelMatrix,
		const in mat4 viewMatrix, const in mat4 projMatrix, const in float dispersion, const in float ior, const in float thickness,
		const in vec3 attenuationColor, const in float attenuationDistance ) {
		vec4 transmittedLight;
		vec3 transmittance;
		#ifdef USE_DISPERSION
			float halfSpread = ( ior - 1.0 ) * 0.025 * dispersion;
			vec3 iors = vec3( ior - halfSpread, ior, ior + halfSpread );
			for ( int i = 0; i < 3; i ++ ) {
				vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, iors[ i ], modelMatrix );
				vec3 refractedRayExit = position + transmissionRay;
				vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
				vec2 refractionCoords = ndcPos.xy / ndcPos.w;
				refractionCoords += 1.0;
				refractionCoords /= 2.0;
				vec4 transmissionSample = getTransmissionSample( refractionCoords, roughness, iors[ i ] );
				transmittedLight[ i ] = transmissionSample[ i ];
				transmittedLight.a += transmissionSample.a;
				transmittance[ i ] = diffuseColor[ i ] * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance )[ i ];
			}
			transmittedLight.a /= 3.0;
		#else
			vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, ior, modelMatrix );
			vec3 refractedRayExit = position + transmissionRay;
			vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
			vec2 refractionCoords = ndcPos.xy / ndcPos.w;
			refractionCoords += 1.0;
			refractionCoords /= 2.0;
			transmittedLight = getTransmissionSample( refractionCoords, roughness, ior );
			transmittance = diffuseColor * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance );
		#endif
		vec3 attenuatedColor = transmittance * transmittedLight.rgb;
		vec3 F = EnvironmentBRDF( n, v, specularColor, specularF90, roughness );
		float transmittanceFactor = ( transmittance.r + transmittance.g + transmittance.b ) / 3.0;
		return vec4( ( 1.0 - F ) * attenuatedColor, 1.0 - ( 1.0 - transmittedLight.a ) * transmittanceFactor );
	}
#endif`,yg=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_SPECULARMAP
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,Bg=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	uniform mat3 mapTransform;
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	uniform mat3 alphaMapTransform;
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	uniform mat3 lightMapTransform;
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	uniform mat3 aoMapTransform;
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	uniform mat3 bumpMapTransform;
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	uniform mat3 normalMapTransform;
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_DISPLACEMENTMAP
	uniform mat3 displacementMapTransform;
	varying vec2 vDisplacementMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	uniform mat3 emissiveMapTransform;
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	uniform mat3 metalnessMapTransform;
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	uniform mat3 roughnessMapTransform;
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	uniform mat3 anisotropyMapTransform;
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	uniform mat3 clearcoatMapTransform;
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform mat3 clearcoatNormalMapTransform;
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform mat3 clearcoatRoughnessMapTransform;
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	uniform mat3 sheenColorMapTransform;
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	uniform mat3 sheenRoughnessMapTransform;
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	uniform mat3 iridescenceMapTransform;
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform mat3 iridescenceThicknessMapTransform;
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SPECULARMAP
	uniform mat3 specularMapTransform;
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	uniform mat3 specularColorMapTransform;
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	uniform mat3 specularIntensityMapTransform;
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,xg=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	vUv = vec3( uv, 1 ).xy;
#endif
#ifdef USE_MAP
	vMapUv = ( mapTransform * vec3( MAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ALPHAMAP
	vAlphaMapUv = ( alphaMapTransform * vec3( ALPHAMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_LIGHTMAP
	vLightMapUv = ( lightMapTransform * vec3( LIGHTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_AOMAP
	vAoMapUv = ( aoMapTransform * vec3( AOMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_BUMPMAP
	vBumpMapUv = ( bumpMapTransform * vec3( BUMPMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_NORMALMAP
	vNormalMapUv = ( normalMapTransform * vec3( NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DISPLACEMENTMAP
	vDisplacementMapUv = ( displacementMapTransform * vec3( DISPLACEMENTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_EMISSIVEMAP
	vEmissiveMapUv = ( emissiveMapTransform * vec3( EMISSIVEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_METALNESSMAP
	vMetalnessMapUv = ( metalnessMapTransform * vec3( METALNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ROUGHNESSMAP
	vRoughnessMapUv = ( roughnessMapTransform * vec3( ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ANISOTROPYMAP
	vAnisotropyMapUv = ( anisotropyMapTransform * vec3( ANISOTROPYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOATMAP
	vClearcoatMapUv = ( clearcoatMapTransform * vec3( CLEARCOATMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	vClearcoatNormalMapUv = ( clearcoatNormalMapTransform * vec3( CLEARCOAT_NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	vClearcoatRoughnessMapUv = ( clearcoatRoughnessMapTransform * vec3( CLEARCOAT_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCEMAP
	vIridescenceMapUv = ( iridescenceMapTransform * vec3( IRIDESCENCEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	vIridescenceThicknessMapUv = ( iridescenceThicknessMapTransform * vec3( IRIDESCENCE_THICKNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_COLORMAP
	vSheenColorMapUv = ( sheenColorMapTransform * vec3( SHEEN_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	vSheenRoughnessMapUv = ( sheenRoughnessMapTransform * vec3( SHEEN_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULARMAP
	vSpecularMapUv = ( specularMapTransform * vec3( SPECULARMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_COLORMAP
	vSpecularColorMapUv = ( specularColorMapTransform * vec3( SPECULAR_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	vSpecularIntensityMapUv = ( specularIntensityMapTransform * vec3( SPECULAR_INTENSITYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_TRANSMISSIONMAP
	vTransmissionMapUv = ( transmissionMapTransform * vec3( TRANSMISSIONMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_THICKNESSMAP
	vThicknessMapUv = ( thicknessMapTransform * vec3( THICKNESSMAP_UV, 1 ) ).xy;
#endif`,Mg=`#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		worldPosition = batchingMatrix * worldPosition;
	#endif
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
	#endif
	worldPosition = modelMatrix * worldPosition;
#endif`,Sg=`varying vec2 vUv;
uniform mat3 uvTransform;
void main() {
	vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}`,vg=`uniform sampler2D t2D;
uniform float backgroundIntensity;
varying vec2 vUv;
void main() {
	vec4 texColor = texture2D( t2D, vUv );
	#ifdef DECODE_VIDEO_TEXTURE
		texColor = vec4( mix( pow( texColor.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), texColor.rgb * 0.0773993808, vec3( lessThanEqual( texColor.rgb, vec3( 0.04045 ) ) ) ), texColor.w );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,wg=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,_g=`#ifdef ENVMAP_TYPE_CUBE
	uniform samplerCube envMap;
#elif defined( ENVMAP_TYPE_CUBE_UV )
	uniform sampler2D envMap;
#endif
uniform float flipEnvMap;
uniform float backgroundBlurriness;
uniform float backgroundIntensity;
uniform mat3 backgroundRotation;
varying vec3 vWorldDirection;
#include <cube_uv_reflection_fragment>
void main() {
	#ifdef ENVMAP_TYPE_CUBE
		vec4 texColor = textureCube( envMap, backgroundRotation * vec3( flipEnvMap * vWorldDirection.x, vWorldDirection.yz ) );
	#elif defined( ENVMAP_TYPE_CUBE_UV )
		vec4 texColor = textureCubeUV( envMap, backgroundRotation * vWorldDirection, backgroundBlurriness );
	#else
		vec4 texColor = vec4( 0.0, 0.0, 0.0, 1.0 );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Dg=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,Qg=`uniform samplerCube tCube;
uniform float tFlip;
uniform float opacity;
varying vec3 vWorldDirection;
void main() {
	vec4 texColor = textureCube( tCube, vec3( tFlip * vWorldDirection.x, vWorldDirection.yz ) );
	gl_FragColor = texColor;
	gl_FragColor.a *= opacity;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Tg=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
varying vec2 vHighPrecisionZW;
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vHighPrecisionZW = gl_Position.zw;
}`,Rg=`#if DEPTH_PACKING == 3200
	uniform float opacity;
#endif
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
varying vec2 vHighPrecisionZW;
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#if DEPTH_PACKING == 3200
		diffuseColor.a = opacity;
	#endif
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <logdepthbuf_fragment>
	#ifdef USE_REVERSED_DEPTH_BUFFER
		float fragCoordZ = vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ];
	#else
		float fragCoordZ = 0.5 * vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ] + 0.5;
	#endif
	#if DEPTH_PACKING == 3200
		gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );
	#elif DEPTH_PACKING == 3201
		gl_FragColor = packDepthToRGBA( fragCoordZ );
	#elif DEPTH_PACKING == 3202
		gl_FragColor = vec4( packDepthToRGB( fragCoordZ ), 1.0 );
	#elif DEPTH_PACKING == 3203
		gl_FragColor = vec4( packDepthToRG( fragCoordZ ), 0.0, 1.0 );
	#endif
}`,Fg=`#define DISTANCE
varying vec3 vWorldPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <worldpos_vertex>
	#include <clipping_planes_vertex>
	vWorldPosition = worldPosition.xyz;
}`,Ug=`#define DISTANCE
uniform vec3 referencePosition;
uniform float nearDistance;
uniform float farDistance;
varying vec3 vWorldPosition;
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <clipping_planes_pars_fragment>
void main () {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	float dist = length( vWorldPosition - referencePosition );
	dist = ( dist - nearDistance ) / ( farDistance - nearDistance );
	dist = saturate( dist );
	gl_FragColor = packDepthToRGBA( dist );
}`,Ng=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
}`,Pg=`uniform sampler2D tEquirect;
varying vec3 vWorldDirection;
#include <common>
void main() {
	vec3 direction = normalize( vWorldDirection );
	vec2 sampleUV = equirectUv( direction );
	gl_FragColor = texture2D( tEquirect, sampleUV );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,kg=`uniform float scale;
attribute float lineDistance;
varying float vLineDistance;
#include <common>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	vLineDistance = scale * lineDistance;
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,Lg=`uniform vec3 diffuse;
uniform float opacity;
uniform float dashSize;
uniform float totalSize;
varying float vLineDistance;
#include <common>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	if ( mod( vLineDistance, totalSize ) > dashSize ) {
		discard;
	}
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,Og=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinbase_vertex>
		#include <skinnormal_vertex>
		#include <defaultnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <fog_vertex>
}`,Gg=`uniform vec3 diffuse;
uniform float opacity;
#ifndef FLAT_SHADED
	varying vec3 vNormal;
#endif
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		reflectedLight.indirectDiffuse += lightMapTexel.rgb * lightMapIntensity * RECIPROCAL_PI;
	#else
		reflectedLight.indirectDiffuse += vec3( 1.0 );
	#endif
	#include <aomap_fragment>
	reflectedLight.indirectDiffuse *= diffuseColor.rgb;
	vec3 outgoingLight = reflectedLight.indirectDiffuse;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,Hg=`#define LAMBERT
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,zg=`#define LAMBERT
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_lambert_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_lambert_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,Vg=`#define MATCAP
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <displacementmap_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
	vViewPosition = - mvPosition.xyz;
}`,qg=`#define MATCAP
uniform vec3 diffuse;
uniform float opacity;
uniform sampler2D matcap;
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	vec3 viewDir = normalize( vViewPosition );
	vec3 x = normalize( vec3( viewDir.z, 0.0, - viewDir.x ) );
	vec3 y = cross( viewDir, x );
	vec2 uv = vec2( dot( x, normal ), dot( y, normal ) ) * 0.495 + 0.5;
	#ifdef USE_MATCAP
		vec4 matcapColor = texture2D( matcap, uv );
	#else
		vec4 matcapColor = vec4( vec3( mix( 0.2, 0.8, uv.y ) ), 1.0 );
	#endif
	vec3 outgoingLight = diffuseColor.rgb * matcapColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,jg=`#define NORMAL
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	vViewPosition = - mvPosition.xyz;
#endif
}`,Wg=`#define NORMAL
uniform float opacity;
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <packing>
#include <uv_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 0.0, 0.0, 0.0, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	gl_FragColor = vec4( packNormalToRGB( normal ), diffuseColor.a );
	#ifdef OPAQUE
		gl_FragColor.a = 1.0;
	#endif
}`,Kg=`#define PHONG
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,Jg=`#define PHONG
uniform vec3 diffuse;
uniform vec3 emissive;
uniform vec3 specular;
uniform float shininess;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_phong_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_phong_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,Yg=`#define STANDARD
varying vec3 vViewPosition;
#ifdef USE_TRANSMISSION
	varying vec3 vWorldPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
#ifdef USE_TRANSMISSION
	vWorldPosition = worldPosition.xyz;
#endif
}`,Xg=`#define STANDARD
#ifdef PHYSICAL
	#define IOR
	#define USE_SPECULAR
#endif
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float roughness;
uniform float metalness;
uniform float opacity;
#ifdef IOR
	uniform float ior;
#endif
#ifdef USE_SPECULAR
	uniform float specularIntensity;
	uniform vec3 specularColor;
	#ifdef USE_SPECULAR_COLORMAP
		uniform sampler2D specularColorMap;
	#endif
	#ifdef USE_SPECULAR_INTENSITYMAP
		uniform sampler2D specularIntensityMap;
	#endif
#endif
#ifdef USE_CLEARCOAT
	uniform float clearcoat;
	uniform float clearcoatRoughness;
#endif
#ifdef USE_DISPERSION
	uniform float dispersion;
#endif
#ifdef USE_IRIDESCENCE
	uniform float iridescence;
	uniform float iridescenceIOR;
	uniform float iridescenceThicknessMinimum;
	uniform float iridescenceThicknessMaximum;
#endif
#ifdef USE_SHEEN
	uniform vec3 sheenColor;
	uniform float sheenRoughness;
	#ifdef USE_SHEEN_COLORMAP
		uniform sampler2D sheenColorMap;
	#endif
	#ifdef USE_SHEEN_ROUGHNESSMAP
		uniform sampler2D sheenRoughnessMap;
	#endif
#endif
#ifdef USE_ANISOTROPY
	uniform vec2 anisotropyVector;
	#ifdef USE_ANISOTROPYMAP
		uniform sampler2D anisotropyMap;
	#endif
#endif
varying vec3 vViewPosition;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <iridescence_fragment>
#include <cube_uv_reflection_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_physical_pars_fragment>
#include <transmission_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <clearcoat_pars_fragment>
#include <iridescence_pars_fragment>
#include <roughnessmap_pars_fragment>
#include <metalnessmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <roughnessmap_fragment>
	#include <metalnessmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <clearcoat_normal_fragment_begin>
	#include <clearcoat_normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_physical_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
	vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
	#include <transmission_fragment>
	vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;
	#ifdef USE_SHEEN
		float sheenEnergyComp = 1.0 - 0.157 * max3( material.sheenColor );
		outgoingLight = outgoingLight * sheenEnergyComp + sheenSpecularDirect + sheenSpecularIndirect;
	#endif
	#ifdef USE_CLEARCOAT
		float dotNVcc = saturate( dot( geometryClearcoatNormal, geometryViewDir ) );
		vec3 Fcc = F_Schlick( material.clearcoatF0, material.clearcoatF90, dotNVcc );
		outgoingLight = outgoingLight * ( 1.0 - material.clearcoat * Fcc ) + ( clearcoatSpecularDirect + clearcoatSpecularIndirect ) * material.clearcoat;
	#endif
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,Zg=`#define TOON
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,$g=`#define TOON
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <gradientmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_toon_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_toon_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,ep=`uniform float size;
uniform float scale;
#include <common>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
#ifdef USE_POINTS_UV
	varying vec2 vUv;
	uniform mat3 uvTransform;
#endif
void main() {
	#ifdef USE_POINTS_UV
		vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	#endif
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	gl_PointSize = size;
	#ifdef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) gl_PointSize *= ( scale / - mvPosition.z );
	#endif
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <fog_vertex>
}`,tp=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <color_pars_fragment>
#include <map_particle_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_particle_fragment>
	#include <color_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,ip=`#include <common>
#include <batching_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <shadowmap_pars_vertex>
void main() {
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,np=`uniform vec3 color;
uniform float opacity;
#include <common>
#include <packing>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <logdepthbuf_pars_fragment>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
void main() {
	#include <logdepthbuf_fragment>
	gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`,ap=`uniform float rotation;
uniform vec2 center;
#include <common>
#include <uv_pars_vertex>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	vec4 mvPosition = modelViewMatrix[ 3 ];
	vec2 scale = vec2( length( modelMatrix[ 0 ].xyz ), length( modelMatrix[ 1 ].xyz ) );
	#ifndef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) scale *= - mvPosition.z;
	#endif
	vec2 alignedPosition = ( position.xy - ( center - vec2( 0.5 ) ) ) * scale;
	vec2 rotatedPosition;
	rotatedPosition.x = cos( rotation ) * alignedPosition.x - sin( rotation ) * alignedPosition.y;
	rotatedPosition.y = sin( rotation ) * alignedPosition.x + cos( rotation ) * alignedPosition.y;
	mvPosition.xy += rotatedPosition;
	gl_Position = projectionMatrix * mvPosition;
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,sp=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`,We={alphahash_fragment:vf,alphahash_pars_fragment:wf,alphamap_fragment:_f,alphamap_pars_fragment:Df,alphatest_fragment:Qf,alphatest_pars_fragment:Tf,aomap_fragment:Rf,aomap_pars_fragment:Ff,batching_pars_vertex:Uf,batching_vertex:Nf,begin_vertex:Pf,beginnormal_vertex:kf,bsdfs:Lf,iridescence_fragment:Of,bumpmap_pars_fragment:Gf,clipping_planes_fragment:Hf,clipping_planes_pars_fragment:zf,clipping_planes_pars_vertex:Vf,clipping_planes_vertex:qf,color_fragment:jf,color_pars_fragment:Wf,color_pars_vertex:Kf,color_vertex:Jf,common:Yf,cube_uv_reflection_fragment:Xf,defaultnormal_vertex:Zf,displacementmap_pars_vertex:$f,displacementmap_vertex:eu,emissivemap_fragment:tu,emissivemap_pars_fragment:iu,colorspace_fragment:nu,colorspace_pars_fragment:au,envmap_fragment:su,envmap_common_pars_fragment:ru,envmap_pars_fragment:Au,envmap_pars_vertex:ou,envmap_physical_pars_fragment:Iu,envmap_vertex:cu,fog_vertex:hu,fog_pars_vertex:lu,fog_fragment:du,fog_pars_fragment:fu,gradientmap_pars_fragment:uu,lightmap_pars_fragment:gu,lights_lambert_fragment:pu,lights_lambert_pars_fragment:mu,lights_pars_begin:bu,lights_toon_fragment:Eu,lights_toon_pars_fragment:Cu,lights_phong_fragment:yu,lights_phong_pars_fragment:Bu,lights_physical_fragment:xu,lights_physical_pars_fragment:Mu,lights_fragment_begin:Su,lights_fragment_maps:vu,lights_fragment_end:wu,logdepthbuf_fragment:_u,logdepthbuf_pars_fragment:Du,logdepthbuf_pars_vertex:Qu,logdepthbuf_vertex:Tu,map_fragment:Ru,map_pars_fragment:Fu,map_particle_fragment:Uu,map_particle_pars_fragment:Nu,metalnessmap_fragment:Pu,metalnessmap_pars_fragment:ku,morphinstance_vertex:Lu,morphcolor_vertex:Ou,morphnormal_vertex:Gu,morphtarget_pars_vertex:Hu,morphtarget_vertex:zu,normal_fragment_begin:Vu,normal_fragment_maps:qu,normal_pars_fragment:ju,normal_pars_vertex:Wu,normal_vertex:Ku,normalmap_pars_fragment:Ju,clearcoat_normal_fragment_begin:Yu,clearcoat_normal_fragment_maps:Xu,clearcoat_pars_fragment:Zu,iridescence_pars_fragment:$u,opaque_fragment:eg,packing:tg,premultiplied_alpha_fragment:ig,project_vertex:ng,dithering_fragment:ag,dithering_pars_fragment:sg,roughnessmap_fragment:rg,roughnessmap_pars_fragment:Ag,shadowmap_pars_fragment:og,shadowmap_pars_vertex:cg,shadowmap_vertex:hg,shadowmask_pars_fragment:lg,skinbase_vertex:dg,skinning_pars_vertex:fg,skinning_vertex:ug,skinnormal_vertex:gg,specularmap_fragment:pg,specularmap_pars_fragment:mg,tonemapping_fragment:bg,tonemapping_pars_fragment:Ig,transmission_fragment:Eg,transmission_pars_fragment:Cg,uv_pars_fragment:yg,uv_pars_vertex:Bg,uv_vertex:xg,worldpos_vertex:Mg,background_vert:Sg,background_frag:vg,backgroundCube_vert:wg,backgroundCube_frag:_g,cube_vert:Dg,cube_frag:Qg,depth_vert:Tg,depth_frag:Rg,distanceRGBA_vert:Fg,distanceRGBA_frag:Ug,equirect_vert:Ng,equirect_frag:Pg,linedashed_vert:kg,linedashed_frag:Lg,meshbasic_vert:Og,meshbasic_frag:Gg,meshlambert_vert:Hg,meshlambert_frag:zg,meshmatcap_vert:Vg,meshmatcap_frag:qg,meshnormal_vert:jg,meshnormal_frag:Wg,meshphong_vert:Kg,meshphong_frag:Jg,meshphysical_vert:Yg,meshphysical_frag:Xg,meshtoon_vert:Zg,meshtoon_frag:$g,points_vert:ep,points_frag:tp,shadow_vert:ip,shadow_frag:np,sprite_vert:ap,sprite_frag:sp},pe={common:{diffuse:{value:new He(16777215)},opacity:{value:1},map:{value:null},mapTransform:{value:new ze},alphaMap:{value:null},alphaMapTransform:{value:new ze},alphaTest:{value:0}},specularmap:{specularMap:{value:null},specularMapTransform:{value:new ze}},envmap:{envMap:{value:null},envMapRotation:{value:new ze},flipEnvMap:{value:-1},reflectivity:{value:1},ior:{value:1.5},refractionRatio:{value:.98}},aomap:{aoMap:{value:null},aoMapIntensity:{value:1},aoMapTransform:{value:new ze}},lightmap:{lightMap:{value:null},lightMapIntensity:{value:1},lightMapTransform:{value:new ze}},bumpmap:{bumpMap:{value:null},bumpMapTransform:{value:new ze},bumpScale:{value:1}},normalmap:{normalMap:{value:null},normalMapTransform:{value:new ze},normalScale:{value:new Ae(1,1)}},displacementmap:{displacementMap:{value:null},displacementMapTransform:{value:new ze},displacementScale:{value:1},displacementBias:{value:0}},emissivemap:{emissiveMap:{value:null},emissiveMapTransform:{value:new ze}},metalnessmap:{metalnessMap:{value:null},metalnessMapTransform:{value:new ze}},roughnessmap:{roughnessMap:{value:null},roughnessMapTransform:{value:new ze}},gradientmap:{gradientMap:{value:null}},fog:{fogDensity:{value:25e-5},fogNear:{value:1},fogFar:{value:2e3},fogColor:{value:new He(16777215)}},lights:{ambientLightColor:{value:[]},lightProbe:{value:[]},directionalLights:{value:[],properties:{direction:{},color:{}}},directionalLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},directionalShadowMap:{value:[]},directionalShadowMatrix:{value:[]},spotLights:{value:[],properties:{color:{},position:{},direction:{},distance:{},coneCos:{},penumbraCos:{},decay:{}}},spotLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},spotLightMap:{value:[]},spotShadowMap:{value:[]},spotLightMatrix:{value:[]},pointLights:{value:[],properties:{color:{},position:{},decay:{},distance:{}}},pointLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{},shadowCameraNear:{},shadowCameraFar:{}}},pointShadowMap:{value:[]},pointShadowMatrix:{value:[]},hemisphereLights:{value:[],properties:{direction:{},skyColor:{},groundColor:{}}},rectAreaLights:{value:[],properties:{color:{},position:{},width:{},height:{}}},ltc_1:{value:null},ltc_2:{value:null}},points:{diffuse:{value:new He(16777215)},opacity:{value:1},size:{value:1},scale:{value:1},map:{value:null},alphaMap:{value:null},alphaMapTransform:{value:new ze},alphaTest:{value:0},uvTransform:{value:new ze}},sprite:{diffuse:{value:new He(16777215)},opacity:{value:1},center:{value:new Ae(.5,.5)},rotation:{value:0},map:{value:null},mapTransform:{value:new ze},alphaMap:{value:null},alphaMapTransform:{value:new ze},alphaTest:{value:0}}},fi={basic:{uniforms:xt([pe.common,pe.specularmap,pe.envmap,pe.aomap,pe.lightmap,pe.fog]),vertexShader:We.meshbasic_vert,fragmentShader:We.meshbasic_frag},lambert:{uniforms:xt([pe.common,pe.specularmap,pe.envmap,pe.aomap,pe.lightmap,pe.emissivemap,pe.bumpmap,pe.normalmap,pe.displacementmap,pe.fog,pe.lights,{emissive:{value:new He(0)}}]),vertexShader:We.meshlambert_vert,fragmentShader:We.meshlambert_frag},phong:{uniforms:xt([pe.common,pe.specularmap,pe.envmap,pe.aomap,pe.lightmap,pe.emissivemap,pe.bumpmap,pe.normalmap,pe.displacementmap,pe.fog,pe.lights,{emissive:{value:new He(0)},specular:{value:new He(1118481)},shininess:{value:30}}]),vertexShader:We.meshphong_vert,fragmentShader:We.meshphong_frag},standard:{uniforms:xt([pe.common,pe.envmap,pe.aomap,pe.lightmap,pe.emissivemap,pe.bumpmap,pe.normalmap,pe.displacementmap,pe.roughnessmap,pe.metalnessmap,pe.fog,pe.lights,{emissive:{value:new He(0)},roughness:{value:1},metalness:{value:0},envMapIntensity:{value:1}}]),vertexShader:We.meshphysical_vert,fragmentShader:We.meshphysical_frag},toon:{uniforms:xt([pe.common,pe.aomap,pe.lightmap,pe.emissivemap,pe.bumpmap,pe.normalmap,pe.displacementmap,pe.gradientmap,pe.fog,pe.lights,{emissive:{value:new He(0)}}]),vertexShader:We.meshtoon_vert,fragmentShader:We.meshtoon_frag},matcap:{uniforms:xt([pe.common,pe.bumpmap,pe.normalmap,pe.displacementmap,pe.fog,{matcap:{value:null}}]),vertexShader:We.meshmatcap_vert,fragmentShader:We.meshmatcap_frag},points:{uniforms:xt([pe.points,pe.fog]),vertexShader:We.points_vert,fragmentShader:We.points_frag},dashed:{uniforms:xt([pe.common,pe.fog,{scale:{value:1},dashSize:{value:1},totalSize:{value:2}}]),vertexShader:We.linedashed_vert,fragmentShader:We.linedashed_frag},depth:{uniforms:xt([pe.common,pe.displacementmap]),vertexShader:We.depth_vert,fragmentShader:We.depth_frag},normal:{uniforms:xt([pe.common,pe.bumpmap,pe.normalmap,pe.displacementmap,{opacity:{value:1}}]),vertexShader:We.meshnormal_vert,fragmentShader:We.meshnormal_frag},sprite:{uniforms:xt([pe.sprite,pe.fog]),vertexShader:We.sprite_vert,fragmentShader:We.sprite_frag},background:{uniforms:{uvTransform:{value:new ze},t2D:{value:null},backgroundIntensity:{value:1}},vertexShader:We.background_vert,fragmentShader:We.background_frag},backgroundCube:{uniforms:{envMap:{value:null},flipEnvMap:{value:-1},backgroundBlurriness:{value:0},backgroundIntensity:{value:1},backgroundRotation:{value:new ze}},vertexShader:We.backgroundCube_vert,fragmentShader:We.backgroundCube_frag},cube:{uniforms:{tCube:{value:null},tFlip:{value:-1},opacity:{value:1}},vertexShader:We.cube_vert,fragmentShader:We.cube_frag},equirect:{uniforms:{tEquirect:{value:null}},vertexShader:We.equirect_vert,fragmentShader:We.equirect_frag},distanceRGBA:{uniforms:xt([pe.common,pe.displacementmap,{referencePosition:{value:new T},nearDistance:{value:1},farDistance:{value:1e3}}]),vertexShader:We.distanceRGBA_vert,fragmentShader:We.distanceRGBA_frag},shadow:{uniforms:xt([pe.lights,pe.fog,{color:{value:new He(0)},opacity:{value:1}}]),vertexShader:We.shadow_vert,fragmentShader:We.shadow_frag}};fi.physical={uniforms:xt([fi.standard.uniforms,{clearcoat:{value:0},clearcoatMap:{value:null},clearcoatMapTransform:{value:new ze},clearcoatNormalMap:{value:null},clearcoatNormalMapTransform:{value:new ze},clearcoatNormalScale:{value:new Ae(1,1)},clearcoatRoughness:{value:0},clearcoatRoughnessMap:{value:null},clearcoatRoughnessMapTransform:{value:new ze},dispersion:{value:0},iridescence:{value:0},iridescenceMap:{value:null},iridescenceMapTransform:{value:new ze},iridescenceIOR:{value:1.3},iridescenceThicknessMinimum:{value:100},iridescenceThicknessMaximum:{value:400},iridescenceThicknessMap:{value:null},iridescenceThicknessMapTransform:{value:new ze},sheen:{value:0},sheenColor:{value:new He(0)},sheenColorMap:{value:null},sheenColorMapTransform:{value:new ze},sheenRoughness:{value:1},sheenRoughnessMap:{value:null},sheenRoughnessMapTransform:{value:new ze},transmission:{value:0},transmissionMap:{value:null},transmissionMapTransform:{value:new ze},transmissionSamplerSize:{value:new Ae},transmissionSamplerMap:{value:null},thickness:{value:0},thicknessMap:{value:null},thicknessMapTransform:{value:new ze},attenuationDistance:{value:0},attenuationColor:{value:new He(0)},specularColor:{value:new He(1,1,1)},specularColorMap:{value:null},specularColorMapTransform:{value:new ze},specularIntensity:{value:1},specularIntensityMap:{value:null},specularIntensityMapTransform:{value:new ze},anisotropyVector:{value:new Ae},anisotropyMap:{value:null},anisotropyMapTransform:{value:new ze}}]),vertexShader:We.meshphysical_vert,fragmentShader:We.meshphysical_frag};var tA={r:0,b:0,g:0},nn=new zt,rp=new Ke;function Ap(n,e,t,i,a,s,r){let A=new He(0),o=s===!0?0:1,c,h,l=null,m=0,f=null;function u(E){let I=E.isScene===!0?E.background:null;return I&&I.isTexture&&(I=(E.backgroundBlurriness>0?t:e).get(I)),I}function p(E){let I=!1,C=u(E);C===null?d(A,o):C&&C.isColor&&(d(C,1),I=!0);let x=n.xr.getEnvironmentBlendMode();x==="additive"?i.buffers.color.setClear(0,0,0,1,r):x==="alpha-blend"&&i.buffers.color.setClear(0,0,0,0,r),(n.autoClear||I)&&(i.buffers.depth.setTest(!0),i.buffers.depth.setMask(!0),i.buffers.color.setMask(!0),n.clear(n.autoClearColor,n.autoClearDepth,n.autoClearStencil))}function g(E,I){let C=u(I);C&&(C.isCubeTexture||C.mapping===Pa)?(h===void 0&&(h=new Qt(new Rn(1,1,1),new $t({name:"BackgroundCubeMaterial",uniforms:tn(fi.backgroundCube.uniforms),vertexShader:fi.backgroundCube.vertexShader,fragmentShader:fi.backgroundCube.fragmentShader,side:wt,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),h.geometry.deleteAttribute("normal"),h.geometry.deleteAttribute("uv"),h.onBeforeRender=function(x,v,_){this.matrixWorld.copyPosition(_.matrixWorld)},Object.defineProperty(h.material,"envMap",{get:function(){return this.uniforms.envMap.value}}),a.update(h)),nn.copy(I.backgroundRotation),nn.x*=-1,nn.y*=-1,nn.z*=-1,C.isCubeTexture&&C.isRenderTargetTexture===!1&&(nn.y*=-1,nn.z*=-1),h.material.uniforms.envMap.value=C,h.material.uniforms.flipEnvMap.value=C.isCubeTexture&&C.isRenderTargetTexture===!1?-1:1,h.material.uniforms.backgroundBlurriness.value=I.backgroundBlurriness,h.material.uniforms.backgroundIntensity.value=I.backgroundIntensity,h.material.uniforms.backgroundRotation.value.setFromMatrix4(rp.makeRotationFromEuler(nn)),h.material.toneMapped=Xe.getTransfer(C.colorSpace)!==tt,(l!==C||m!==C.version||f!==n.toneMapping)&&(h.material.needsUpdate=!0,l=C,m=C.version,f=n.toneMapping),h.layers.enableAll(),E.unshift(h,h.geometry,h.material,0,0,null)):C&&C.isTexture&&(c===void 0&&(c=new Qt(new Ra(2,2),new $t({name:"BackgroundMaterial",uniforms:tn(fi.background.uniforms),vertexShader:fi.background.vertexShader,fragmentShader:fi.background.fragmentShader,side:yi,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),c.geometry.deleteAttribute("normal"),Object.defineProperty(c.material,"map",{get:function(){return this.uniforms.t2D.value}}),a.update(c)),c.material.uniforms.t2D.value=C,c.material.uniforms.backgroundIntensity.value=I.backgroundIntensity,c.material.toneMapped=Xe.getTransfer(C.colorSpace)!==tt,C.matrixAutoUpdate===!0&&C.updateMatrix(),c.material.uniforms.uvTransform.value.copy(C.matrix),(l!==C||m!==C.version||f!==n.toneMapping)&&(c.material.needsUpdate=!0,l=C,m=C.version,f=n.toneMapping),c.layers.enableAll(),E.unshift(c,c.geometry,c.material,0,0,null))}function d(E,I){E.getRGB(tA,zo(n)),i.buffers.color.setClear(tA.r,tA.g,tA.b,I,r)}function b(){h!==void 0&&(h.geometry.dispose(),h.material.dispose(),h=void 0),c!==void 0&&(c.geometry.dispose(),c.material.dispose(),c=void 0)}return{getClearColor:function(){return A},setClearColor:function(E,I=1){A.set(E),o=I,d(A,o)},getClearAlpha:function(){return o},setClearAlpha:function(E){o=E,d(A,o)},render:p,addToRenderList:g,dispose:b}}function op(n,e){let t=n.getParameter(n.MAX_VERTEX_ATTRIBS),i={},a=m(null),s=a,r=!1;function A(B,D,R,P,G){let O=!1,k=l(P,R,D);s!==k&&(s=k,c(s.object)),O=f(B,P,R,G),O&&u(B,P,R,G),G!==null&&e.update(G,n.ELEMENT_ARRAY_BUFFER),(O||r)&&(r=!1,I(B,D,R,P),G!==null&&n.bindBuffer(n.ELEMENT_ARRAY_BUFFER,e.get(G).buffer))}function o(){return n.createVertexArray()}function c(B){return n.bindVertexArray(B)}function h(B){return n.deleteVertexArray(B)}function l(B,D,R){let P=R.wireframe===!0,G=i[B.id];G===void 0&&(G={},i[B.id]=G);let O=G[D.id];O===void 0&&(O={},G[D.id]=O);let k=O[P];return k===void 0&&(k=m(o()),O[P]=k),k}function m(B){let D=[],R=[],P=[];for(let G=0;G<t;G++)D[G]=0,R[G]=0,P[G]=0;return{geometry:null,program:null,wireframe:!1,newAttributes:D,enabledAttributes:R,attributeDivisors:P,object:B,attributes:{},index:null}}function f(B,D,R,P){let G=s.attributes,O=D.attributes,k=0,K=R.getAttributes();for(let H in K)if(K[H].location>=0){let oe=G[H],le=O[H];if(le===void 0&&(H==="instanceMatrix"&&B.instanceMatrix&&(le=B.instanceMatrix),H==="instanceColor"&&B.instanceColor&&(le=B.instanceColor)),oe===void 0||oe.attribute!==le||le&&oe.data!==le.data)return!0;k++}return s.attributesNum!==k||s.index!==P}function u(B,D,R,P){let G={},O=D.attributes,k=0,K=R.getAttributes();for(let H in K)if(K[H].location>=0){let oe=O[H];oe===void 0&&(H==="instanceMatrix"&&B.instanceMatrix&&(oe=B.instanceMatrix),H==="instanceColor"&&B.instanceColor&&(oe=B.instanceColor));let le={};le.attribute=oe,oe&&oe.data&&(le.data=oe.data),G[H]=le,k++}s.attributes=G,s.attributesNum=k,s.index=P}function p(){let B=s.newAttributes;for(let D=0,R=B.length;D<R;D++)B[D]=0}function g(B){d(B,0)}function d(B,D){let R=s.newAttributes,P=s.enabledAttributes,G=s.attributeDivisors;R[B]=1,P[B]===0&&(n.enableVertexAttribArray(B),P[B]=1),G[B]!==D&&(n.vertexAttribDivisor(B,D),G[B]=D)}function b(){let B=s.newAttributes,D=s.enabledAttributes;for(let R=0,P=D.length;R<P;R++)D[R]!==B[R]&&(n.disableVertexAttribArray(R),D[R]=0)}function E(B,D,R,P,G,O,k){k===!0?n.vertexAttribIPointer(B,D,R,G,O):n.vertexAttribPointer(B,D,R,P,G,O)}function I(B,D,R,P){p();let G=P.attributes,O=R.getAttributes(),k=D.defaultAttributeValues;for(let K in O){let H=O[K];if(H.location>=0){let ee=G[K];if(ee===void 0&&(K==="instanceMatrix"&&B.instanceMatrix&&(ee=B.instanceMatrix),K==="instanceColor"&&B.instanceColor&&(ee=B.instanceColor)),ee!==void 0){let oe=ee.normalized,le=ee.itemSize,Ee=e.get(ee);if(Ee===void 0)continue;let Ue=Ee.buffer,Qe=Ee.type,Ce=Ee.bytesPerElement,j=Qe===n.INT||Qe===n.UNSIGNED_INT||ee.gpuType===Ir;if(ee.isInterleavedBufferAttribute){let J=ee.data,ge=J.stride,ye=ee.offset;if(J.isInstancedInterleavedBuffer){for(let Be=0;Be<H.locationSize;Be++)d(H.location+Be,J.meshPerAttribute);B.isInstancedMesh!==!0&&P._maxInstanceCount===void 0&&(P._maxInstanceCount=J.meshPerAttribute*J.count)}else for(let Be=0;Be<H.locationSize;Be++)g(H.location+Be);n.bindBuffer(n.ARRAY_BUFFER,Ue);for(let Be=0;Be<H.locationSize;Be++)E(H.location+Be,le/H.locationSize,Qe,oe,ge*Ce,(ye+le/H.locationSize*Be)*Ce,j)}else{if(ee.isInstancedBufferAttribute){for(let J=0;J<H.locationSize;J++)d(H.location+J,ee.meshPerAttribute);B.isInstancedMesh!==!0&&P._maxInstanceCount===void 0&&(P._maxInstanceCount=ee.meshPerAttribute*ee.count)}else for(let J=0;J<H.locationSize;J++)g(H.location+J);n.bindBuffer(n.ARRAY_BUFFER,Ue);for(let J=0;J<H.locationSize;J++)E(H.location+J,le/H.locationSize,Qe,oe,le*Ce,le/H.locationSize*J*Ce,j)}}else if(k!==void 0){let oe=k[K];if(oe!==void 0)switch(oe.length){case 2:n.vertexAttrib2fv(H.location,oe);break;case 3:n.vertexAttrib3fv(H.location,oe);break;case 4:n.vertexAttrib4fv(H.location,oe);break;default:n.vertexAttrib1fv(H.location,oe)}}}}b()}function C(){_();for(let B in i){let D=i[B];for(let R in D){let P=D[R];for(let G in P)h(P[G].object),delete P[G];delete D[R]}delete i[B]}}function x(B){if(i[B.id]===void 0)return;let D=i[B.id];for(let R in D){let P=D[R];for(let G in P)h(P[G].object),delete P[G];delete D[R]}delete i[B.id]}function v(B){for(let D in i){let R=i[D];if(R[B.id]===void 0)continue;let P=R[B.id];for(let G in P)h(P[G].object),delete P[G];delete R[B.id]}}function _(){M(),r=!0,s!==a&&(s=a,c(s.object))}function M(){a.geometry=null,a.program=null,a.wireframe=!1}return{setup:A,reset:_,resetDefaultState:M,dispose:C,releaseStatesOfGeometry:x,releaseStatesOfProgram:v,initAttributes:p,enableAttribute:g,disableUnusedAttributes:b}}function cp(n,e,t){let i;function a(c){i=c}function s(c,h){n.drawArrays(i,c,h),t.update(h,i,1)}function r(c,h,l){l!==0&&(n.drawArraysInstanced(i,c,h,l),t.update(h,i,l))}function A(c,h,l){if(l===0)return;e.get("WEBGL_multi_draw").multiDrawArraysWEBGL(i,c,0,h,0,l);let f=0;for(let u=0;u<l;u++)f+=h[u];t.update(f,i,1)}function o(c,h,l,m){if(l===0)return;let f=e.get("WEBGL_multi_draw");if(f===null)for(let u=0;u<c.length;u++)r(c[u],h[u],m[u]);else{f.multiDrawArraysInstancedWEBGL(i,c,0,h,0,m,0,l);let u=0;for(let p=0;p<l;p++)u+=h[p]*m[p];t.update(u,i,1)}}this.setMode=a,this.render=s,this.renderInstances=r,this.renderMultiDraw=A,this.renderMultiDrawInstances=o}function hp(n,e,t,i){let a;function s(){if(a!==void 0)return a;if(e.has("EXT_texture_filter_anisotropic")===!0){let v=e.get("EXT_texture_filter_anisotropic");a=n.getParameter(v.MAX_TEXTURE_MAX_ANISOTROPY_EXT)}else a=0;return a}function r(v){return!(v!==qt&&i.convert(v)!==n.getParameter(n.IMPLEMENTATION_COLOR_READ_FORMAT))}function A(v){let _=v===Ln&&(e.has("EXT_color_buffer_half_float")||e.has("EXT_color_buffer_float"));return!(v!==ei&&i.convert(v)!==n.getParameter(n.IMPLEMENTATION_COLOR_READ_TYPE)&&v!==ti&&!_)}function o(v){if(v==="highp"){if(n.getShaderPrecisionFormat(n.VERTEX_SHADER,n.HIGH_FLOAT).precision>0&&n.getShaderPrecisionFormat(n.FRAGMENT_SHADER,n.HIGH_FLOAT).precision>0)return"highp";v="mediump"}return v==="mediump"&&n.getShaderPrecisionFormat(n.VERTEX_SHADER,n.MEDIUM_FLOAT).precision>0&&n.getShaderPrecisionFormat(n.FRAGMENT_SHADER,n.MEDIUM_FLOAT).precision>0?"mediump":"lowp"}let c=t.precision!==void 0?t.precision:"highp",h=o(c);h!==c&&(console.warn("THREE.WebGLRenderer:",c,"not supported, using",h,"instead."),c=h);let l=t.logarithmicDepthBuffer===!0,m=t.reversedDepthBuffer===!0&&e.has("EXT_clip_control"),f=n.getParameter(n.MAX_TEXTURE_IMAGE_UNITS),u=n.getParameter(n.MAX_VERTEX_TEXTURE_IMAGE_UNITS),p=n.getParameter(n.MAX_TEXTURE_SIZE),g=n.getParameter(n.MAX_CUBE_MAP_TEXTURE_SIZE),d=n.getParameter(n.MAX_VERTEX_ATTRIBS),b=n.getParameter(n.MAX_VERTEX_UNIFORM_VECTORS),E=n.getParameter(n.MAX_VARYING_VECTORS),I=n.getParameter(n.MAX_FRAGMENT_UNIFORM_VECTORS),C=u>0,x=n.getParameter(n.MAX_SAMPLES);return{isWebGL2:!0,getMaxAnisotropy:s,getMaxPrecision:o,textureFormatReadable:r,textureTypeReadable:A,precision:c,logarithmicDepthBuffer:l,reversedDepthBuffer:m,maxTextures:f,maxVertexTextures:u,maxTextureSize:p,maxCubemapSize:g,maxAttributes:d,maxVertexUniforms:b,maxVaryings:E,maxFragmentUniforms:I,vertexTextures:C,maxSamples:x}}function lp(n){let e=this,t=null,i=0,a=!1,s=!1,r=new ai,A=new ze,o={value:null,needsUpdate:!1};this.uniform=o,this.numPlanes=0,this.numIntersection=0,this.init=function(l,m){let f=l.length!==0||m||i!==0||a;return a=m,i=l.length,f},this.beginShadows=function(){s=!0,h(null)},this.endShadows=function(){s=!1},this.setGlobalState=function(l,m){t=h(l,m,0)},this.setState=function(l,m,f){let u=l.clippingPlanes,p=l.clipIntersection,g=l.clipShadows,d=n.get(l);if(!a||u===null||u.length===0||s&&!g)s?h(null):c();else{let b=s?0:i,E=b*4,I=d.clippingState||null;o.value=I,I=h(u,m,E,f);for(let C=0;C!==E;++C)I[C]=t[C];d.clippingState=I,this.numIntersection=p?this.numPlanes:0,this.numPlanes+=b}};function c(){o.value!==t&&(o.value=t,o.needsUpdate=i>0),e.numPlanes=i,e.numIntersection=0}function h(l,m,f,u){let p=l!==null?l.length:0,g=null;if(p!==0){if(g=o.value,u!==!0||g===null){let d=f+p*4,b=m.matrixWorldInverse;A.getNormalMatrix(b),(g===null||g.length<d)&&(g=new Float32Array(d));for(let E=0,I=f;E!==p;++E,I+=4)r.copy(l[E]).applyMatrix4(b,A),r.normal.toArray(g,I),g[I+3]=r.constant}o.value=g,o.needsUpdate=!0}return e.numPlanes=p,e.numIntersection=0,g}}function dp(n){let e=new WeakMap;function t(r,A){return A===pr?r.mapping=$i:A===mr&&(r.mapping=en),r}function i(r){if(r&&r.isTexture){let A=r.mapping;if(A===pr||A===mr)if(e.has(r)){let o=e.get(r).texture;return t(o,r.mapping)}else{let o=r.image;if(o&&o.height>0){let c=new Fs(o.height);return c.fromEquirectangularTexture(n,r),e.set(r,c),r.addEventListener("dispose",a),t(c.texture,r.mapping)}else return null}}return r}function a(r){let A=r.target;A.removeEventListener("dispose",a);let o=e.get(A);o!==void 0&&(e.delete(A),o.dispose())}function s(){e=new WeakMap}return{get:i,dispose:s}}var zn=4,al=[.125,.215,.35,.446,.526,.582],rn=20,Ko=new Na,sl=new He,Jo=null,Yo=0,Xo=0,Zo=!1,sn=(1+Math.sqrt(5))/2,Hn=1/sn,rl=[new T(-sn,Hn,0),new T(sn,Hn,0),new T(-Hn,0,sn),new T(Hn,0,sn),new T(0,sn,-Hn),new T(0,sn,Hn),new T(-1,1,-1),new T(1,1,-1),new T(-1,1,1),new T(1,1,1)],fp=new T,aA=class{constructor(e){this._renderer=e,this._pingPongRenderTarget=null,this._lodMax=0,this._cubeSize=0,this._lodPlanes=[],this._sizeLods=[],this._sigmas=[],this._blurMaterial=null,this._cubemapMaterial=null,this._equirectMaterial=null,this._compileMaterial(this._blurMaterial)}fromScene(e,t=0,i=.1,a=100,s={}){let{size:r=256,position:A=fp}=s;Jo=this._renderer.getRenderTarget(),Yo=this._renderer.getActiveCubeFace(),Xo=this._renderer.getActiveMipmapLevel(),Zo=this._renderer.xr.enabled,this._renderer.xr.enabled=!1,this._setSize(r);let o=this._allocateTargets();return o.depthBuffer=!0,this._sceneToCubeUV(e,i,a,o,A),t>0&&this._blur(o,0,0,t),this._applyPMREM(o),this._cleanup(o),o}fromEquirectangular(e,t=null){return this._fromTexture(e,t)}fromCubemap(e,t=null){return this._fromTexture(e,t)}compileCubemapShader(){this._cubemapMaterial===null&&(this._cubemapMaterial=cl(),this._compileMaterial(this._cubemapMaterial))}compileEquirectangularShader(){this._equirectMaterial===null&&(this._equirectMaterial=ol(),this._compileMaterial(this._equirectMaterial))}dispose(){this._dispose(),this._cubemapMaterial!==null&&this._cubemapMaterial.dispose(),this._equirectMaterial!==null&&this._equirectMaterial.dispose()}_setSize(e){this._lodMax=Math.floor(Math.log2(e)),this._cubeSize=Math.pow(2,this._lodMax)}_dispose(){this._blurMaterial!==null&&this._blurMaterial.dispose(),this._pingPongRenderTarget!==null&&this._pingPongRenderTarget.dispose();for(let e=0;e<this._lodPlanes.length;e++)this._lodPlanes[e].dispose()}_cleanup(e){this._renderer.setRenderTarget(Jo,Yo,Xo),this._renderer.xr.enabled=Zo,e.scissorTest=!1,iA(e,0,0,e.width,e.height)}_fromTexture(e,t){e.mapping===$i||e.mapping===en?this._setSize(e.image.length===0?16:e.image[0].width||e.image[0].image.width):this._setSize(e.image.width/4),Jo=this._renderer.getRenderTarget(),Yo=this._renderer.getActiveCubeFace(),Xo=this._renderer.getActiveMipmapLevel(),Zo=this._renderer.xr.enabled,this._renderer.xr.enabled=!1;let i=t||this._allocateTargets();return this._textureToCubeUV(e,i),this._applyPMREM(i),this._cleanup(i),i}_allocateTargets(){let e=3*Math.max(this._cubeSize,112),t=4*this._cubeSize,i={magFilter:Zt,minFilter:Zt,generateMipmaps:!1,type:Ln,format:qt,colorSpace:Ji,depthBuffer:!1},a=Al(e,t,i);if(this._pingPongRenderTarget===null||this._pingPongRenderTarget.width!==e||this._pingPongRenderTarget.height!==t){this._pingPongRenderTarget!==null&&this._dispose(),this._pingPongRenderTarget=Al(e,t,i);let{_lodMax:s}=this;({sizeLods:this._sizeLods,lodPlanes:this._lodPlanes,sigmas:this._sigmas}=up(s)),this._blurMaterial=gp(s,e,t)}return a}_compileMaterial(e){let t=new Qt(this._lodPlanes[0],e);this._renderer.compile(t,Ko)}_sceneToCubeUV(e,t,i,a,s){let o=new yt(90,1,t,i),c=[1,-1,1,1,1,1],h=[1,1,1,-1,-1,-1],l=this._renderer,m=l.autoClear,f=l.toneMapping;l.getClearColor(sl),l.toneMapping=Mi,l.autoClear=!1,l.state.buffers.depth.getReversed()&&(l.setRenderTarget(a),l.clearDepth(),l.setRenderTarget(null));let p=new fa({name:"PMREM.Background",side:wt,depthWrite:!1,depthTest:!1}),g=new Qt(new Rn,p),d=!1,b=e.background;b?b.isColor&&(p.color.copy(b),e.background=null,d=!0):(p.color.copy(sl),d=!0);for(let E=0;E<6;E++){let I=E%3;I===0?(o.up.set(0,c[E],0),o.position.set(s.x,s.y,s.z),o.lookAt(s.x+h[E],s.y,s.z)):I===1?(o.up.set(0,0,c[E]),o.position.set(s.x,s.y,s.z),o.lookAt(s.x,s.y+h[E],s.z)):(o.up.set(0,c[E],0),o.position.set(s.x,s.y,s.z),o.lookAt(s.x,s.y,s.z+h[E]));let C=this._cubeSize;iA(a,I*C,E>2?C:0,C,C),l.setRenderTarget(a),d&&l.render(g,o),l.render(e,o)}g.geometry.dispose(),g.material.dispose(),l.toneMapping=f,l.autoClear=m,e.background=b}_textureToCubeUV(e,t){let i=this._renderer,a=e.mapping===$i||e.mapping===en;a?(this._cubemapMaterial===null&&(this._cubemapMaterial=cl()),this._cubemapMaterial.uniforms.flipEnvMap.value=e.isRenderTargetTexture===!1?-1:1):this._equirectMaterial===null&&(this._equirectMaterial=ol());let s=a?this._cubemapMaterial:this._equirectMaterial,r=new Qt(this._lodPlanes[0],s),A=s.uniforms;A.envMap.value=e;let o=this._cubeSize;iA(t,0,0,3*o,2*o),i.setRenderTarget(t),i.render(r,Ko)}_applyPMREM(e){let t=this._renderer,i=t.autoClear;t.autoClear=!1;let a=this._lodPlanes.length;for(let s=1;s<a;s++){let r=Math.sqrt(this._sigmas[s]*this._sigmas[s]-this._sigmas[s-1]*this._sigmas[s-1]),A=rl[(a-s-1)%rl.length];this._blur(e,s-1,s,r,A)}t.autoClear=i}_blur(e,t,i,a,s){let r=this._pingPongRenderTarget;this._halfBlur(e,r,t,i,a,"latitudinal",s),this._halfBlur(r,e,i,i,a,"longitudinal",s)}_halfBlur(e,t,i,a,s,r,A){let o=this._renderer,c=this._blurMaterial;r!=="latitudinal"&&r!=="longitudinal"&&console.error("blur direction must be either latitudinal or longitudinal!");let h=3,l=new Qt(this._lodPlanes[a],c),m=c.uniforms,f=this._sizeLods[i]-1,u=isFinite(s)?Math.PI/(2*f):2*Math.PI/(2*rn-1),p=s/u,g=isFinite(s)?1+Math.floor(h*p):rn;g>rn&&console.warn(`sigmaRadians, ${s}, is too large and will clip, as it requested ${g} samples when the maximum is set to ${rn}`);let d=[],b=0;for(let v=0;v<rn;++v){let _=v/p,M=Math.exp(-_*_/2);d.push(M),v===0?b+=M:v<g&&(b+=2*M)}for(let v=0;v<d.length;v++)d[v]=d[v]/b;m.envMap.value=e.texture,m.samples.value=g,m.weights.value=d,m.latitudinal.value=r==="latitudinal",A&&(m.poleAxis.value=A);let{_lodMax:E}=this;m.dTheta.value=u,m.mipInt.value=E-i;let I=this._sizeLods[a],C=3*I*(a>E-zn?a-E+zn:0),x=4*(this._cubeSize-I);iA(t,C,x,3*I,2*I),o.setRenderTarget(t),o.render(l,Ko)}};function up(n){let e=[],t=[],i=[],a=n,s=n-zn+1+al.length;for(let r=0;r<s;r++){let A=Math.pow(2,a);t.push(A);let o=1/A;r>n-zn?o=al[r-n+zn-1]:r===0&&(o=0),i.push(o);let c=1/(A-2),h=-c,l=1+c,m=[h,h,l,h,l,l,h,h,l,l,h,l],f=6,u=6,p=3,g=2,d=1,b=new Float32Array(p*u*f),E=new Float32Array(g*u*f),I=new Float32Array(d*u*f);for(let x=0;x<f;x++){let v=x%3*2/3-1,_=x>2?0:-1,M=[v,_,0,v+2/3,_,0,v+2/3,_+1,0,v,_,0,v+2/3,_+1,0,v,_+1,0];b.set(M,p*u*x),E.set(m,g*u*x);let B=[x,x,x,x,x,x];I.set(B,d*u*x)}let C=new ut;C.setAttribute("position",new vt(b,p)),C.setAttribute("uv",new vt(E,g)),C.setAttribute("faceIndex",new vt(I,d)),e.push(C),a>zn&&a--}return{lodPlanes:e,sizeLods:t,sigmas:i}}function Al(n,e,t){let i=new oi(n,e,t);return i.texture.mapping=Pa,i.texture.name="PMREM.cubeUv",i.scissorTest=!0,i}function iA(n,e,t,i,a){n.viewport.set(e,t,i,a),n.scissor.set(e,t,i,a)}function gp(n,e,t){let i=new Float32Array(rn),a=new T(0,1,0);return new $t({name:"SphericalGaussianBlur",defines:{n:rn,CUBEUV_TEXEL_WIDTH:1/e,CUBEUV_TEXEL_HEIGHT:1/t,CUBEUV_MAX_MIP:`${n}.0`},uniforms:{envMap:{value:null},samples:{value:1},weights:{value:i},latitudinal:{value:!1},dTheta:{value:0},mipInt:{value:0},poleAxis:{value:a}},vertexShader:oc(),fragmentShader:`

			precision mediump float;
			precision mediump int;

			varying vec3 vOutputDirection;

			uniform sampler2D envMap;
			uniform int samples;
			uniform float weights[ n ];
			uniform bool latitudinal;
			uniform float dTheta;
			uniform float mipInt;
			uniform vec3 poleAxis;

			#define ENVMAP_TYPE_CUBE_UV
			#include <cube_uv_reflection_fragment>

			vec3 getSample( float theta, vec3 axis ) {

				float cosTheta = cos( theta );
				// Rodrigues' axis-angle rotation
				vec3 sampleDirection = vOutputDirection * cosTheta
					+ cross( axis, vOutputDirection ) * sin( theta )
					+ axis * dot( axis, vOutputDirection ) * ( 1.0 - cosTheta );

				return bilinearCubeUV( envMap, sampleDirection, mipInt );

			}

			void main() {

				vec3 axis = latitudinal ? poleAxis : cross( poleAxis, vOutputDirection );

				if ( all( equal( axis, vec3( 0.0 ) ) ) ) {

					axis = vec3( vOutputDirection.z, 0.0, - vOutputDirection.x );

				}

				axis = normalize( axis );

				gl_FragColor = vec4( 0.0, 0.0, 0.0, 1.0 );
				gl_FragColor.rgb += weights[ 0 ] * getSample( 0.0, axis );

				for ( int i = 1; i < n; i++ ) {

					if ( i >= samples ) {

						break;

					}

					float theta = dTheta * float( i );
					gl_FragColor.rgb += weights[ i ] * getSample( -1.0 * theta, axis );
					gl_FragColor.rgb += weights[ i ] * getSample( theta, axis );

				}

			}
		`,blending:xi,depthTest:!1,depthWrite:!1})}function ol(){return new $t({name:"EquirectangularToCubeUV",uniforms:{envMap:{value:null}},vertexShader:oc(),fragmentShader:`

			precision mediump float;
			precision mediump int;

			varying vec3 vOutputDirection;

			uniform sampler2D envMap;

			#include <common>

			void main() {

				vec3 outputDirection = normalize( vOutputDirection );
				vec2 uv = equirectUv( outputDirection );

				gl_FragColor = vec4( texture2D ( envMap, uv ).rgb, 1.0 );

			}
		`,blending:xi,depthTest:!1,depthWrite:!1})}function cl(){return new $t({name:"CubemapToCubeUV",uniforms:{envMap:{value:null},flipEnvMap:{value:-1}},vertexShader:oc(),fragmentShader:`

			precision mediump float;
			precision mediump int;

			uniform float flipEnvMap;

			varying vec3 vOutputDirection;

			uniform samplerCube envMap;

			void main() {

				gl_FragColor = textureCube( envMap, vec3( flipEnvMap * vOutputDirection.x, vOutputDirection.yz ) );

			}
		`,blending:xi,depthTest:!1,depthWrite:!1})}function oc(){return`

		precision mediump float;
		precision mediump int;

		attribute float faceIndex;

		varying vec3 vOutputDirection;

		// RH coordinate system; PMREM face-indexing convention
		vec3 getDirection( vec2 uv, float face ) {

			uv = 2.0 * uv - 1.0;

			vec3 direction = vec3( uv, 1.0 );

			if ( face == 0.0 ) {

				direction = direction.zyx; // ( 1, v, u ) pos x

			} else if ( face == 1.0 ) {

				direction = direction.xzy;
				direction.xz *= -1.0; // ( -u, 1, -v ) pos y

			} else if ( face == 2.0 ) {

				direction.x *= -1.0; // ( -u, v, 1 ) pos z

			} else if ( face == 3.0 ) {

				direction = direction.zyx;
				direction.xz *= -1.0; // ( -1, v, -u ) neg x

			} else if ( face == 4.0 ) {

				direction = direction.xzy;
				direction.xy *= -1.0; // ( -u, -1, v ) neg y

			} else if ( face == 5.0 ) {

				direction.z *= -1.0; // ( u, v, -1 ) neg z

			}

			return direction;

		}

		void main() {

			vOutputDirection = getDirection( uv, faceIndex );
			gl_Position = vec4( position, 1.0 );

		}
	`}function pp(n){let e=new WeakMap,t=null;function i(A){if(A&&A.isTexture){let o=A.mapping,c=o===pr||o===mr,h=o===$i||o===en;if(c||h){let l=e.get(A),m=l!==void 0?l.texture.pmremVersion:0;if(A.isRenderTargetTexture&&A.pmremVersion!==m)return t===null&&(t=new aA(n)),l=c?t.fromEquirectangular(A,l):t.fromCubemap(A,l),l.texture.pmremVersion=A.pmremVersion,e.set(A,l),l.texture;if(l!==void 0)return l.texture;{let f=A.image;return c&&f&&f.height>0||h&&f&&a(f)?(t===null&&(t=new aA(n)),l=c?t.fromEquirectangular(A):t.fromCubemap(A),l.texture.pmremVersion=A.pmremVersion,e.set(A,l),A.addEventListener("dispose",s),l.texture):null}}}return A}function a(A){let o=0,c=6;for(let h=0;h<c;h++)A[h]!==void 0&&o++;return o===c}function s(A){let o=A.target;o.removeEventListener("dispose",s);let c=e.get(o);c!==void 0&&(e.delete(o),c.dispose())}function r(){e=new WeakMap,t!==null&&(t.dispose(),t=null)}return{get:i,dispose:r}}function mp(n){let e={};function t(i){if(e[i]!==void 0)return e[i];let a;switch(i){case"WEBGL_depth_texture":a=n.getExtension("WEBGL_depth_texture")||n.getExtension("MOZ_WEBGL_depth_texture")||n.getExtension("WEBKIT_WEBGL_depth_texture");break;case"EXT_texture_filter_anisotropic":a=n.getExtension("EXT_texture_filter_anisotropic")||n.getExtension("MOZ_EXT_texture_filter_anisotropic")||n.getExtension("WEBKIT_EXT_texture_filter_anisotropic");break;case"WEBGL_compressed_texture_s3tc":a=n.getExtension("WEBGL_compressed_texture_s3tc")||n.getExtension("MOZ_WEBGL_compressed_texture_s3tc")||n.getExtension("WEBKIT_WEBGL_compressed_texture_s3tc");break;case"WEBGL_compressed_texture_pvrtc":a=n.getExtension("WEBGL_compressed_texture_pvrtc")||n.getExtension("WEBKIT_WEBGL_compressed_texture_pvrtc");break;default:a=n.getExtension(i)}return e[i]=a,a}return{has:function(i){return t(i)!==null},init:function(){t("EXT_color_buffer_float"),t("WEBGL_clip_cull_distance"),t("OES_texture_float_linear"),t("EXT_color_buffer_half_float"),t("WEBGL_multisampled_render_to_texture"),t("WEBGL_render_shared_exponent")},get:function(i){let a=t(i);return a===null&&Dn("THREE.WebGLRenderer: "+i+" extension not supported."),a}}}function bp(n,e,t,i){let a={},s=new WeakMap;function r(l){let m=l.target;m.index!==null&&e.remove(m.index);for(let u in m.attributes)e.remove(m.attributes[u]);m.removeEventListener("dispose",r),delete a[m.id];let f=s.get(m);f&&(e.remove(f),s.delete(m)),i.releaseStatesOfGeometry(m),m.isInstancedBufferGeometry===!0&&delete m._maxInstanceCount,t.memory.geometries--}function A(l,m){return a[m.id]===!0||(m.addEventListener("dispose",r),a[m.id]=!0,t.memory.geometries++),m}function o(l){let m=l.attributes;for(let f in m)e.update(m[f],n.ARRAY_BUFFER)}function c(l){let m=[],f=l.index,u=l.attributes.position,p=0;if(f!==null){let b=f.array;p=f.version;for(let E=0,I=b.length;E<I;E+=3){let C=b[E+0],x=b[E+1],v=b[E+2];m.push(C,x,x,v,v,C)}}else if(u!==void 0){let b=u.array;p=u.version;for(let E=0,I=b.length/3-1;E<I;E+=3){let C=E+0,x=E+1,v=E+2;m.push(C,x,x,v,v,C)}}else return;let g=new(Ho(m)?ga:ua)(m,1);g.version=p;let d=s.get(l);d&&e.remove(d),s.set(l,g)}function h(l){let m=s.get(l);if(m){let f=l.index;f!==null&&m.version<f.version&&c(l)}else c(l);return s.get(l)}return{get:A,update:o,getWireframeAttribute:h}}function Ip(n,e,t){let i;function a(m){i=m}let s,r;function A(m){s=m.type,r=m.bytesPerElement}function o(m,f){n.drawElements(i,f,s,m*r),t.update(f,i,1)}function c(m,f,u){u!==0&&(n.drawElementsInstanced(i,f,s,m*r,u),t.update(f,i,u))}function h(m,f,u){if(u===0)return;e.get("WEBGL_multi_draw").multiDrawElementsWEBGL(i,f,0,s,m,0,u);let g=0;for(let d=0;d<u;d++)g+=f[d];t.update(g,i,1)}function l(m,f,u,p){if(u===0)return;let g=e.get("WEBGL_multi_draw");if(g===null)for(let d=0;d<m.length;d++)c(m[d]/r,f[d],p[d]);else{g.multiDrawElementsInstancedWEBGL(i,f,0,s,m,0,p,0,u);let d=0;for(let b=0;b<u;b++)d+=f[b]*p[b];t.update(d,i,1)}}this.setMode=a,this.setIndex=A,this.render=o,this.renderInstances=c,this.renderMultiDraw=h,this.renderMultiDrawInstances=l}function Ep(n){let e={geometries:0,textures:0},t={frame:0,calls:0,triangles:0,points:0,lines:0};function i(s,r,A){switch(t.calls++,r){case n.TRIANGLES:t.triangles+=A*(s/3);break;case n.LINES:t.lines+=A*(s/2);break;case n.LINE_STRIP:t.lines+=A*(s-1);break;case n.LINE_LOOP:t.lines+=A*s;break;case n.POINTS:t.points+=A*s;break;default:console.error("THREE.WebGLInfo: Unknown draw mode:",r);break}}function a(){t.calls=0,t.triangles=0,t.points=0,t.lines=0}return{memory:e,render:t,programs:null,autoReset:!0,reset:a,update:i}}function Cp(n,e,t){let i=new WeakMap,a=new lt;function s(r,A,o){let c=r.morphTargetInfluences,h=A.morphAttributes.position||A.morphAttributes.normal||A.morphAttributes.color,l=h!==void 0?h.length:0,m=i.get(A);if(m===void 0||m.count!==l){let M=function(){v.dispose(),i.delete(A),A.removeEventListener("dispose",M)};m!==void 0&&m.texture.dispose();let f=A.morphAttributes.position!==void 0,u=A.morphAttributes.normal!==void 0,p=A.morphAttributes.color!==void 0,g=A.morphAttributes.position||[],d=A.morphAttributes.normal||[],b=A.morphAttributes.color||[],E=0;f===!0&&(E=1),u===!0&&(E=2),p===!0&&(E=3);let I=A.attributes.position.count*E,C=1;I>e.maxTextureSize&&(C=Math.ceil(I/e.maxTextureSize),I=e.maxTextureSize);let x=new Float32Array(I*C*4*l),v=new da(x,I,C,l);v.type=ti,v.needsUpdate=!0;let _=E*4;for(let B=0;B<l;B++){let D=g[B],R=d[B],P=b[B],G=I*C*4*B;for(let O=0;O<D.count;O++){let k=O*_;f===!0&&(a.fromBufferAttribute(D,O),x[G+k+0]=a.x,x[G+k+1]=a.y,x[G+k+2]=a.z,x[G+k+3]=0),u===!0&&(a.fromBufferAttribute(R,O),x[G+k+4]=a.x,x[G+k+5]=a.y,x[G+k+6]=a.z,x[G+k+7]=0),p===!0&&(a.fromBufferAttribute(P,O),x[G+k+8]=a.x,x[G+k+9]=a.y,x[G+k+10]=a.z,x[G+k+11]=P.itemSize===4?a.w:1)}}m={count:l,texture:v,size:new Ae(I,C)},i.set(A,m),A.addEventListener("dispose",M)}if(r.isInstancedMesh===!0&&r.morphTexture!==null)o.getUniforms().setValue(n,"morphTexture",r.morphTexture,t);else{let f=0;for(let p=0;p<c.length;p++)f+=c[p];let u=A.morphTargetsRelative?1:1-f;o.getUniforms().setValue(n,"morphTargetBaseInfluence",u),o.getUniforms().setValue(n,"morphTargetInfluences",c)}o.getUniforms().setValue(n,"morphTargetsTexture",m.texture,t),o.getUniforms().setValue(n,"morphTargetsTextureSize",m.size)}return{update:s}}function yp(n,e,t,i){let a=new WeakMap;function s(o){let c=i.render.frame,h=o.geometry,l=e.get(o,h);if(a.get(l)!==c&&(e.update(l),a.set(l,c)),o.isInstancedMesh&&(o.hasEventListener("dispose",A)===!1&&o.addEventListener("dispose",A),a.get(o)!==c&&(t.update(o.instanceMatrix,n.ARRAY_BUFFER),o.instanceColor!==null&&t.update(o.instanceColor,n.ARRAY_BUFFER),a.set(o,c))),o.isSkinnedMesh){let m=o.skeleton;a.get(m)!==c&&(m.update(),a.set(m,c))}return l}function r(){a=new WeakMap}function A(o){let c=o.target;c.removeEventListener("dispose",A),t.remove(c.instanceMatrix),c.instanceColor!==null&&t.remove(c.instanceColor)}return{update:s,dispose:r}}var _l=new Bt,hl=new Ca(1,1),Dl=new da,Ql=new Ts,Tl=new ma,ll=[],dl=[],fl=new Float32Array(16),ul=new Float32Array(9),gl=new Float32Array(4);function qn(n,e,t){let i=n[0];if(i<=0||i>0)return n;let a=e*t,s=ll[a];if(s===void 0&&(s=new Float32Array(a),ll[a]=s),e!==0){i.toArray(s,0);for(let r=1,A=0;r!==e;++r)A+=t,n[r].toArray(s,A)}return s}function pt(n,e){if(n.length!==e.length)return!1;for(let t=0,i=n.length;t<i;t++)if(n[t]!==e[t])return!1;return!0}function mt(n,e){for(let t=0,i=e.length;t<i;t++)n[t]=e[t]}function sA(n,e){let t=dl[e];t===void 0&&(t=new Int32Array(e),dl[e]=t);for(let i=0;i!==e;++i)t[i]=n.allocateTextureUnit();return t}function Bp(n,e){let t=this.cache;t[0]!==e&&(n.uniform1f(this.addr,e),t[0]=e)}function xp(n,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y)&&(n.uniform2f(this.addr,e.x,e.y),t[0]=e.x,t[1]=e.y);else{if(pt(t,e))return;n.uniform2fv(this.addr,e),mt(t,e)}}function Mp(n,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z)&&(n.uniform3f(this.addr,e.x,e.y,e.z),t[0]=e.x,t[1]=e.y,t[2]=e.z);else if(e.r!==void 0)(t[0]!==e.r||t[1]!==e.g||t[2]!==e.b)&&(n.uniform3f(this.addr,e.r,e.g,e.b),t[0]=e.r,t[1]=e.g,t[2]=e.b);else{if(pt(t,e))return;n.uniform3fv(this.addr,e),mt(t,e)}}function Sp(n,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z||t[3]!==e.w)&&(n.uniform4f(this.addr,e.x,e.y,e.z,e.w),t[0]=e.x,t[1]=e.y,t[2]=e.z,t[3]=e.w);else{if(pt(t,e))return;n.uniform4fv(this.addr,e),mt(t,e)}}function vp(n,e){let t=this.cache,i=e.elements;if(i===void 0){if(pt(t,e))return;n.uniformMatrix2fv(this.addr,!1,e),mt(t,e)}else{if(pt(t,i))return;gl.set(i),n.uniformMatrix2fv(this.addr,!1,gl),mt(t,i)}}function wp(n,e){let t=this.cache,i=e.elements;if(i===void 0){if(pt(t,e))return;n.uniformMatrix3fv(this.addr,!1,e),mt(t,e)}else{if(pt(t,i))return;ul.set(i),n.uniformMatrix3fv(this.addr,!1,ul),mt(t,i)}}function _p(n,e){let t=this.cache,i=e.elements;if(i===void 0){if(pt(t,e))return;n.uniformMatrix4fv(this.addr,!1,e),mt(t,e)}else{if(pt(t,i))return;fl.set(i),n.uniformMatrix4fv(this.addr,!1,fl),mt(t,i)}}function Dp(n,e){let t=this.cache;t[0]!==e&&(n.uniform1i(this.addr,e),t[0]=e)}function Qp(n,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y)&&(n.uniform2i(this.addr,e.x,e.y),t[0]=e.x,t[1]=e.y);else{if(pt(t,e))return;n.uniform2iv(this.addr,e),mt(t,e)}}function Tp(n,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z)&&(n.uniform3i(this.addr,e.x,e.y,e.z),t[0]=e.x,t[1]=e.y,t[2]=e.z);else{if(pt(t,e))return;n.uniform3iv(this.addr,e),mt(t,e)}}function Rp(n,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z||t[3]!==e.w)&&(n.uniform4i(this.addr,e.x,e.y,e.z,e.w),t[0]=e.x,t[1]=e.y,t[2]=e.z,t[3]=e.w);else{if(pt(t,e))return;n.uniform4iv(this.addr,e),mt(t,e)}}function Fp(n,e){let t=this.cache;t[0]!==e&&(n.uniform1ui(this.addr,e),t[0]=e)}function Up(n,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y)&&(n.uniform2ui(this.addr,e.x,e.y),t[0]=e.x,t[1]=e.y);else{if(pt(t,e))return;n.uniform2uiv(this.addr,e),mt(t,e)}}function Np(n,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z)&&(n.uniform3ui(this.addr,e.x,e.y,e.z),t[0]=e.x,t[1]=e.y,t[2]=e.z);else{if(pt(t,e))return;n.uniform3uiv(this.addr,e),mt(t,e)}}function Pp(n,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z||t[3]!==e.w)&&(n.uniform4ui(this.addr,e.x,e.y,e.z,e.w),t[0]=e.x,t[1]=e.y,t[2]=e.z,t[3]=e.w);else{if(pt(t,e))return;n.uniform4uiv(this.addr,e),mt(t,e)}}function kp(n,e,t){let i=this.cache,a=t.allocateTextureUnit();i[0]!==a&&(n.uniform1i(this.addr,a),i[0]=a);let s;this.type===n.SAMPLER_2D_SHADOW?(hl.compareFunction=Lo,s=hl):s=_l,t.setTexture2D(e||s,a)}function Lp(n,e,t){let i=this.cache,a=t.allocateTextureUnit();i[0]!==a&&(n.uniform1i(this.addr,a),i[0]=a),t.setTexture3D(e||Ql,a)}function Op(n,e,t){let i=this.cache,a=t.allocateTextureUnit();i[0]!==a&&(n.uniform1i(this.addr,a),i[0]=a),t.setTextureCube(e||Tl,a)}function Gp(n,e,t){let i=this.cache,a=t.allocateTextureUnit();i[0]!==a&&(n.uniform1i(this.addr,a),i[0]=a),t.setTexture2DArray(e||Dl,a)}function Hp(n){switch(n){case 5126:return Bp;case 35664:return xp;case 35665:return Mp;case 35666:return Sp;case 35674:return vp;case 35675:return wp;case 35676:return _p;case 5124:case 35670:return Dp;case 35667:case 35671:return Qp;case 35668:case 35672:return Tp;case 35669:case 35673:return Rp;case 5125:return Fp;case 36294:return Up;case 36295:return Np;case 36296:return Pp;case 35678:case 36198:case 36298:case 36306:case 35682:return kp;case 35679:case 36299:case 36307:return Lp;case 35680:case 36300:case 36308:case 36293:return Op;case 36289:case 36303:case 36311:case 36292:return Gp}}function zp(n,e){n.uniform1fv(this.addr,e)}function Vp(n,e){let t=qn(e,this.size,2);n.uniform2fv(this.addr,t)}function qp(n,e){let t=qn(e,this.size,3);n.uniform3fv(this.addr,t)}function jp(n,e){let t=qn(e,this.size,4);n.uniform4fv(this.addr,t)}function Wp(n,e){let t=qn(e,this.size,4);n.uniformMatrix2fv(this.addr,!1,t)}function Kp(n,e){let t=qn(e,this.size,9);n.uniformMatrix3fv(this.addr,!1,t)}function Jp(n,e){let t=qn(e,this.size,16);n.uniformMatrix4fv(this.addr,!1,t)}function Yp(n,e){n.uniform1iv(this.addr,e)}function Xp(n,e){n.uniform2iv(this.addr,e)}function Zp(n,e){n.uniform3iv(this.addr,e)}function $p(n,e){n.uniform4iv(this.addr,e)}function em(n,e){n.uniform1uiv(this.addr,e)}function tm(n,e){n.uniform2uiv(this.addr,e)}function im(n,e){n.uniform3uiv(this.addr,e)}function nm(n,e){n.uniform4uiv(this.addr,e)}function am(n,e,t){let i=this.cache,a=e.length,s=sA(t,a);pt(i,s)||(n.uniform1iv(this.addr,s),mt(i,s));for(let r=0;r!==a;++r)t.setTexture2D(e[r]||_l,s[r])}function sm(n,e,t){let i=this.cache,a=e.length,s=sA(t,a);pt(i,s)||(n.uniform1iv(this.addr,s),mt(i,s));for(let r=0;r!==a;++r)t.setTexture3D(e[r]||Ql,s[r])}function rm(n,e,t){let i=this.cache,a=e.length,s=sA(t,a);pt(i,s)||(n.uniform1iv(this.addr,s),mt(i,s));for(let r=0;r!==a;++r)t.setTextureCube(e[r]||Tl,s[r])}function Am(n,e,t){let i=this.cache,a=e.length,s=sA(t,a);pt(i,s)||(n.uniform1iv(this.addr,s),mt(i,s));for(let r=0;r!==a;++r)t.setTexture2DArray(e[r]||Dl,s[r])}function om(n){switch(n){case 5126:return zp;case 35664:return Vp;case 35665:return qp;case 35666:return jp;case 35674:return Wp;case 35675:return Kp;case 35676:return Jp;case 5124:case 35670:return Yp;case 35667:case 35671:return Xp;case 35668:case 35672:return Zp;case 35669:case 35673:return $p;case 5125:return em;case 36294:return tm;case 36295:return im;case 36296:return nm;case 35678:case 36198:case 36298:case 36306:case 35682:return am;case 35679:case 36299:case 36307:return sm;case 35680:case 36300:case 36308:case 36293:return rm;case 36289:case 36303:case 36311:case 36292:return Am}}var ec=class{constructor(e,t,i){this.id=e,this.addr=i,this.cache=[],this.type=t.type,this.setValue=Hp(t.type)}},tc=class{constructor(e,t,i){this.id=e,this.addr=i,this.cache=[],this.type=t.type,this.size=t.size,this.setValue=om(t.type)}},ic=class{constructor(e){this.id=e,this.seq=[],this.map={}}setValue(e,t,i){let a=this.seq;for(let s=0,r=a.length;s!==r;++s){let A=a[s];A.setValue(e,t[A.id],i)}}},$o=/(\w+)(\])?(\[|\.)?/g;function pl(n,e){n.seq.push(e),n.map[e.id]=e}function cm(n,e,t){let i=n.name,a=i.length;for($o.lastIndex=0;;){let s=$o.exec(i),r=$o.lastIndex,A=s[1],o=s[2]==="]",c=s[3];if(o&&(A=A|0),c===void 0||c==="["&&r+2===a){pl(t,c===void 0?new ec(A,n,e):new tc(A,n,e));break}else{let l=t.map[A];l===void 0&&(l=new ic(A),pl(t,l)),t=l}}}var Vn=class{constructor(e,t){this.seq=[],this.map={};let i=e.getProgramParameter(t,e.ACTIVE_UNIFORMS);for(let a=0;a<i;++a){let s=e.getActiveUniform(t,a),r=e.getUniformLocation(t,s.name);cm(s,r,this)}}setValue(e,t,i,a){let s=this.map[t];s!==void 0&&s.setValue(e,i,a)}setOptional(e,t,i){let a=t[i];a!==void 0&&this.setValue(e,i,a)}static upload(e,t,i,a){for(let s=0,r=t.length;s!==r;++s){let A=t[s],o=i[A.id];o.needsUpdate!==!1&&A.setValue(e,o.value,a)}}static seqWithValue(e,t){let i=[];for(let a=0,s=e.length;a!==s;++a){let r=e[a];r.id in t&&i.push(r)}return i}};function ml(n,e,t){let i=n.createShader(e);return n.shaderSource(i,t),n.compileShader(i),i}var hm=37297,lm=0;function dm(n,e){let t=n.split(`
`),i=[],a=Math.max(e-6,0),s=Math.min(e+6,t.length);for(let r=a;r<s;r++){let A=r+1;i.push(`${A===e?">":" "} ${A}: ${t[r]}`)}return i.join(`
`)}var bl=new ze;function fm(n){Xe._getMatrix(bl,Xe.workingColorSpace,n);let e=`mat3( ${bl.elements.map(t=>t.toFixed(4))} )`;switch(Xe.getTransfer(n)){case ca:return[e,"LinearTransferOETF"];case tt:return[e,"sRGBTransferOETF"];default:return console.warn("THREE.WebGLProgram: Unsupported color space: ",n),[e,"LinearTransferOETF"]}}function Il(n,e,t){let i=n.getShaderParameter(e,n.COMPILE_STATUS),s=(n.getShaderInfoLog(e)||"").trim();if(i&&s==="")return"";let r=/ERROR: 0:(\d+)/.exec(s);if(r){let A=parseInt(r[1]);return t.toUpperCase()+`

`+s+`

`+dm(n.getShaderSource(e),A)}else return s}function um(n,e){let t=fm(e);return[`vec4 ${n}( vec4 value ) {`,`	return ${t[1]}( vec4( value.rgb * ${t[0]}, value.a ) );`,"}"].join(`
`)}function gm(n,e){let t;switch(e){case Dh:t="Linear";break;case Qh:t="Reinhard";break;case Th:t="Cineon";break;case Rh:t="ACESFilmic";break;case Uh:t="AgX";break;case Nh:t="Neutral";break;case Fh:t="Custom";break;default:console.warn("THREE.WebGLProgram: Unsupported toneMapping:",e),t="Linear"}return"vec3 "+n+"( vec3 color ) { return "+t+"ToneMapping( color ); }"}var nA=new T;function pm(){Xe.getLuminanceCoefficients(nA);let n=nA.x.toFixed(4),e=nA.y.toFixed(4),t=nA.z.toFixed(4);return["float luminance( const in vec3 rgb ) {",`	const vec3 weights = vec3( ${n}, ${e}, ${t} );`,"	return dot( weights, rgb );","}"].join(`
`)}function mm(n){return[n.extensionClipCullDistance?"#extension GL_ANGLE_clip_cull_distance : require":"",n.extensionMultiDraw?"#extension GL_ANGLE_multi_draw : require":""].filter(za).join(`
`)}function bm(n){let e=[];for(let t in n){let i=n[t];i!==!1&&e.push("#define "+t+" "+i)}return e.join(`
`)}function Im(n,e){let t={},i=n.getProgramParameter(e,n.ACTIVE_ATTRIBUTES);for(let a=0;a<i;a++){let s=n.getActiveAttrib(e,a),r=s.name,A=1;s.type===n.FLOAT_MAT2&&(A=2),s.type===n.FLOAT_MAT3&&(A=3),s.type===n.FLOAT_MAT4&&(A=4),t[r]={type:s.type,location:n.getAttribLocation(e,r),locationSize:A}}return t}function za(n){return n!==""}function El(n,e){let t=e.numSpotLightShadows+e.numSpotLightMaps-e.numSpotLightShadowsWithMaps;return n.replace(/NUM_DIR_LIGHTS/g,e.numDirLights).replace(/NUM_SPOT_LIGHTS/g,e.numSpotLights).replace(/NUM_SPOT_LIGHT_MAPS/g,e.numSpotLightMaps).replace(/NUM_SPOT_LIGHT_COORDS/g,t).replace(/NUM_RECT_AREA_LIGHTS/g,e.numRectAreaLights).replace(/NUM_POINT_LIGHTS/g,e.numPointLights).replace(/NUM_HEMI_LIGHTS/g,e.numHemiLights).replace(/NUM_DIR_LIGHT_SHADOWS/g,e.numDirLightShadows).replace(/NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS/g,e.numSpotLightShadowsWithMaps).replace(/NUM_SPOT_LIGHT_SHADOWS/g,e.numSpotLightShadows).replace(/NUM_POINT_LIGHT_SHADOWS/g,e.numPointLightShadows)}function Cl(n,e){return n.replace(/NUM_CLIPPING_PLANES/g,e.numClippingPlanes).replace(/UNION_CLIPPING_PLANES/g,e.numClippingPlanes-e.numClipIntersection)}var Em=/^[ \t]*#include +<([\w\d./]+)>/gm;function nc(n){return n.replace(Em,ym)}var Cm=new Map;function ym(n,e){let t=We[e];if(t===void 0){let i=Cm.get(e);if(i!==void 0)t=We[i],console.warn('THREE.WebGLRenderer: Shader chunk "%s" has been deprecated. Use "%s" instead.',e,i);else throw new Error("Can not resolve #include <"+e+">")}return nc(t)}var Bm=/#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\d+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g;function yl(n){return n.replace(Bm,xm)}function xm(n,e,t,i){let a="";for(let s=parseInt(e);s<parseInt(t);s++)a+=i.replace(/\[\s*i\s*\]/g,"[ "+s+" ]").replace(/UNROLLED_LOOP_INDEX/g,s);return a}function Bl(n){let e=`precision ${n.precision} float;
	precision ${n.precision} int;
	precision ${n.precision} sampler2D;
	precision ${n.precision} samplerCube;
	precision ${n.precision} sampler3D;
	precision ${n.precision} sampler2DArray;
	precision ${n.precision} sampler2DShadow;
	precision ${n.precision} samplerCubeShadow;
	precision ${n.precision} sampler2DArrayShadow;
	precision ${n.precision} isampler2D;
	precision ${n.precision} isampler3D;
	precision ${n.precision} isamplerCube;
	precision ${n.precision} isampler2DArray;
	precision ${n.precision} usampler2D;
	precision ${n.precision} usampler3D;
	precision ${n.precision} usamplerCube;
	precision ${n.precision} usampler2DArray;
	`;return n.precision==="highp"?e+=`
#define HIGH_PRECISION`:n.precision==="mediump"?e+=`
#define MEDIUM_PRECISION`:n.precision==="lowp"&&(e+=`
#define LOW_PRECISION`),e}function Mm(n){let e="SHADOWMAP_TYPE_BASIC";return n.shadowMapType===vo?e="SHADOWMAP_TYPE_PCF":n.shadowMapType===ch?e="SHADOWMAP_TYPE_PCF_SOFT":n.shadowMapType===li&&(e="SHADOWMAP_TYPE_VSM"),e}function Sm(n){let e="ENVMAP_TYPE_CUBE";if(n.envMap)switch(n.envMapMode){case $i:case en:e="ENVMAP_TYPE_CUBE";break;case Pa:e="ENVMAP_TYPE_CUBE_UV";break}return e}function vm(n){let e="ENVMAP_MODE_REFLECTION";if(n.envMap)switch(n.envMapMode){case en:e="ENVMAP_MODE_REFRACTION";break}return e}function wm(n){let e="ENVMAP_BLENDING_NONE";if(n.envMap)switch(n.combine){case gr:e="ENVMAP_BLENDING_MULTIPLY";break;case wh:e="ENVMAP_BLENDING_MIX";break;case _h:e="ENVMAP_BLENDING_ADD";break}return e}function _m(n){let e=n.envMapCubeUVHeight;if(e===null)return null;let t=Math.log2(e)-2,i=1/e;return{texelWidth:1/(3*Math.max(Math.pow(2,t),112)),texelHeight:i,maxMip:t}}function Dm(n,e,t,i){let a=n.getContext(),s=t.defines,r=t.vertexShader,A=t.fragmentShader,o=Mm(t),c=Sm(t),h=vm(t),l=wm(t),m=_m(t),f=mm(t),u=bm(s),p=a.createProgram(),g,d,b=t.glslVersion?"#version "+t.glslVersion+`
`:"";t.isRawShaderMaterial?(g=["#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,u].filter(za).join(`
`),g.length>0&&(g+=`
`),d=["#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,u].filter(za).join(`
`),d.length>0&&(d+=`
`)):(g=[Bl(t),"#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,u,t.extensionClipCullDistance?"#define USE_CLIP_DISTANCE":"",t.batching?"#define USE_BATCHING":"",t.batchingColor?"#define USE_BATCHING_COLOR":"",t.instancing?"#define USE_INSTANCING":"",t.instancingColor?"#define USE_INSTANCING_COLOR":"",t.instancingMorph?"#define USE_INSTANCING_MORPH":"",t.useFog&&t.fog?"#define USE_FOG":"",t.useFog&&t.fogExp2?"#define FOG_EXP2":"",t.map?"#define USE_MAP":"",t.envMap?"#define USE_ENVMAP":"",t.envMap?"#define "+h:"",t.lightMap?"#define USE_LIGHTMAP":"",t.aoMap?"#define USE_AOMAP":"",t.bumpMap?"#define USE_BUMPMAP":"",t.normalMap?"#define USE_NORMALMAP":"",t.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",t.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",t.displacementMap?"#define USE_DISPLACEMENTMAP":"",t.emissiveMap?"#define USE_EMISSIVEMAP":"",t.anisotropy?"#define USE_ANISOTROPY":"",t.anisotropyMap?"#define USE_ANISOTROPYMAP":"",t.clearcoatMap?"#define USE_CLEARCOATMAP":"",t.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",t.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",t.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",t.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",t.specularMap?"#define USE_SPECULARMAP":"",t.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",t.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",t.roughnessMap?"#define USE_ROUGHNESSMAP":"",t.metalnessMap?"#define USE_METALNESSMAP":"",t.alphaMap?"#define USE_ALPHAMAP":"",t.alphaHash?"#define USE_ALPHAHASH":"",t.transmission?"#define USE_TRANSMISSION":"",t.transmissionMap?"#define USE_TRANSMISSIONMAP":"",t.thicknessMap?"#define USE_THICKNESSMAP":"",t.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",t.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",t.mapUv?"#define MAP_UV "+t.mapUv:"",t.alphaMapUv?"#define ALPHAMAP_UV "+t.alphaMapUv:"",t.lightMapUv?"#define LIGHTMAP_UV "+t.lightMapUv:"",t.aoMapUv?"#define AOMAP_UV "+t.aoMapUv:"",t.emissiveMapUv?"#define EMISSIVEMAP_UV "+t.emissiveMapUv:"",t.bumpMapUv?"#define BUMPMAP_UV "+t.bumpMapUv:"",t.normalMapUv?"#define NORMALMAP_UV "+t.normalMapUv:"",t.displacementMapUv?"#define DISPLACEMENTMAP_UV "+t.displacementMapUv:"",t.metalnessMapUv?"#define METALNESSMAP_UV "+t.metalnessMapUv:"",t.roughnessMapUv?"#define ROUGHNESSMAP_UV "+t.roughnessMapUv:"",t.anisotropyMapUv?"#define ANISOTROPYMAP_UV "+t.anisotropyMapUv:"",t.clearcoatMapUv?"#define CLEARCOATMAP_UV "+t.clearcoatMapUv:"",t.clearcoatNormalMapUv?"#define CLEARCOAT_NORMALMAP_UV "+t.clearcoatNormalMapUv:"",t.clearcoatRoughnessMapUv?"#define CLEARCOAT_ROUGHNESSMAP_UV "+t.clearcoatRoughnessMapUv:"",t.iridescenceMapUv?"#define IRIDESCENCEMAP_UV "+t.iridescenceMapUv:"",t.iridescenceThicknessMapUv?"#define IRIDESCENCE_THICKNESSMAP_UV "+t.iridescenceThicknessMapUv:"",t.sheenColorMapUv?"#define SHEEN_COLORMAP_UV "+t.sheenColorMapUv:"",t.sheenRoughnessMapUv?"#define SHEEN_ROUGHNESSMAP_UV "+t.sheenRoughnessMapUv:"",t.specularMapUv?"#define SPECULARMAP_UV "+t.specularMapUv:"",t.specularColorMapUv?"#define SPECULAR_COLORMAP_UV "+t.specularColorMapUv:"",t.specularIntensityMapUv?"#define SPECULAR_INTENSITYMAP_UV "+t.specularIntensityMapUv:"",t.transmissionMapUv?"#define TRANSMISSIONMAP_UV "+t.transmissionMapUv:"",t.thicknessMapUv?"#define THICKNESSMAP_UV "+t.thicknessMapUv:"",t.vertexTangents&&t.flatShading===!1?"#define USE_TANGENT":"",t.vertexColors?"#define USE_COLOR":"",t.vertexAlphas?"#define USE_COLOR_ALPHA":"",t.vertexUv1s?"#define USE_UV1":"",t.vertexUv2s?"#define USE_UV2":"",t.vertexUv3s?"#define USE_UV3":"",t.pointsUvs?"#define USE_POINTS_UV":"",t.flatShading?"#define FLAT_SHADED":"",t.skinning?"#define USE_SKINNING":"",t.morphTargets?"#define USE_MORPHTARGETS":"",t.morphNormals&&t.flatShading===!1?"#define USE_MORPHNORMALS":"",t.morphColors?"#define USE_MORPHCOLORS":"",t.morphTargetsCount>0?"#define MORPHTARGETS_TEXTURE_STRIDE "+t.morphTextureStride:"",t.morphTargetsCount>0?"#define MORPHTARGETS_COUNT "+t.morphTargetsCount:"",t.doubleSided?"#define DOUBLE_SIDED":"",t.flipSided?"#define FLIP_SIDED":"",t.shadowMapEnabled?"#define USE_SHADOWMAP":"",t.shadowMapEnabled?"#define "+o:"",t.sizeAttenuation?"#define USE_SIZEATTENUATION":"",t.numLightProbes>0?"#define USE_LIGHT_PROBES":"",t.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",t.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 modelMatrix;","uniform mat4 modelViewMatrix;","uniform mat4 projectionMatrix;","uniform mat4 viewMatrix;","uniform mat3 normalMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;","#ifdef USE_INSTANCING","	attribute mat4 instanceMatrix;","#endif","#ifdef USE_INSTANCING_COLOR","	attribute vec3 instanceColor;","#endif","#ifdef USE_INSTANCING_MORPH","	uniform sampler2D morphTexture;","#endif","attribute vec3 position;","attribute vec3 normal;","attribute vec2 uv;","#ifdef USE_UV1","	attribute vec2 uv1;","#endif","#ifdef USE_UV2","	attribute vec2 uv2;","#endif","#ifdef USE_UV3","	attribute vec2 uv3;","#endif","#ifdef USE_TANGENT","	attribute vec4 tangent;","#endif","#if defined( USE_COLOR_ALPHA )","	attribute vec4 color;","#elif defined( USE_COLOR )","	attribute vec3 color;","#endif","#ifdef USE_SKINNING","	attribute vec4 skinIndex;","	attribute vec4 skinWeight;","#endif",`
`].filter(za).join(`
`),d=[Bl(t),"#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,u,t.useFog&&t.fog?"#define USE_FOG":"",t.useFog&&t.fogExp2?"#define FOG_EXP2":"",t.alphaToCoverage?"#define ALPHA_TO_COVERAGE":"",t.map?"#define USE_MAP":"",t.matcap?"#define USE_MATCAP":"",t.envMap?"#define USE_ENVMAP":"",t.envMap?"#define "+c:"",t.envMap?"#define "+h:"",t.envMap?"#define "+l:"",m?"#define CUBEUV_TEXEL_WIDTH "+m.texelWidth:"",m?"#define CUBEUV_TEXEL_HEIGHT "+m.texelHeight:"",m?"#define CUBEUV_MAX_MIP "+m.maxMip+".0":"",t.lightMap?"#define USE_LIGHTMAP":"",t.aoMap?"#define USE_AOMAP":"",t.bumpMap?"#define USE_BUMPMAP":"",t.normalMap?"#define USE_NORMALMAP":"",t.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",t.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",t.emissiveMap?"#define USE_EMISSIVEMAP":"",t.anisotropy?"#define USE_ANISOTROPY":"",t.anisotropyMap?"#define USE_ANISOTROPYMAP":"",t.clearcoat?"#define USE_CLEARCOAT":"",t.clearcoatMap?"#define USE_CLEARCOATMAP":"",t.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",t.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",t.dispersion?"#define USE_DISPERSION":"",t.iridescence?"#define USE_IRIDESCENCE":"",t.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",t.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",t.specularMap?"#define USE_SPECULARMAP":"",t.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",t.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",t.roughnessMap?"#define USE_ROUGHNESSMAP":"",t.metalnessMap?"#define USE_METALNESSMAP":"",t.alphaMap?"#define USE_ALPHAMAP":"",t.alphaTest?"#define USE_ALPHATEST":"",t.alphaHash?"#define USE_ALPHAHASH":"",t.sheen?"#define USE_SHEEN":"",t.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",t.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",t.transmission?"#define USE_TRANSMISSION":"",t.transmissionMap?"#define USE_TRANSMISSIONMAP":"",t.thicknessMap?"#define USE_THICKNESSMAP":"",t.vertexTangents&&t.flatShading===!1?"#define USE_TANGENT":"",t.vertexColors||t.instancingColor||t.batchingColor?"#define USE_COLOR":"",t.vertexAlphas?"#define USE_COLOR_ALPHA":"",t.vertexUv1s?"#define USE_UV1":"",t.vertexUv2s?"#define USE_UV2":"",t.vertexUv3s?"#define USE_UV3":"",t.pointsUvs?"#define USE_POINTS_UV":"",t.gradientMap?"#define USE_GRADIENTMAP":"",t.flatShading?"#define FLAT_SHADED":"",t.doubleSided?"#define DOUBLE_SIDED":"",t.flipSided?"#define FLIP_SIDED":"",t.shadowMapEnabled?"#define USE_SHADOWMAP":"",t.shadowMapEnabled?"#define "+o:"",t.premultipliedAlpha?"#define PREMULTIPLIED_ALPHA":"",t.numLightProbes>0?"#define USE_LIGHT_PROBES":"",t.decodeVideoTexture?"#define DECODE_VIDEO_TEXTURE":"",t.decodeVideoTextureEmissive?"#define DECODE_VIDEO_TEXTURE_EMISSIVE":"",t.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",t.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 viewMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;",t.toneMapping!==Mi?"#define TONE_MAPPING":"",t.toneMapping!==Mi?We.tonemapping_pars_fragment:"",t.toneMapping!==Mi?gm("toneMapping",t.toneMapping):"",t.dithering?"#define DITHERING":"",t.opaque?"#define OPAQUE":"",We.colorspace_pars_fragment,um("linearToOutputTexel",t.outputColorSpace),pm(),t.useDepthPacking?"#define DEPTH_PACKING "+t.depthPacking:"",`
`].filter(za).join(`
`)),r=nc(r),r=El(r,t),r=Cl(r,t),A=nc(A),A=El(A,t),A=Cl(A,t),r=yl(r),A=yl(A),t.isRawShaderMaterial!==!0&&(b=`#version 300 es
`,g=[f,"#define attribute in","#define varying out","#define texture2D texture"].join(`
`)+`
`+g,d=["#define varying in",t.glslVersion===Oo?"":"layout(location = 0) out highp vec4 pc_fragColor;",t.glslVersion===Oo?"":"#define gl_FragColor pc_fragColor","#define gl_FragDepthEXT gl_FragDepth","#define texture2D texture","#define textureCube texture","#define texture2DProj textureProj","#define texture2DLodEXT textureLod","#define texture2DProjLodEXT textureProjLod","#define textureCubeLodEXT textureLod","#define texture2DGradEXT textureGrad","#define texture2DProjGradEXT textureProjGrad","#define textureCubeGradEXT textureGrad"].join(`
`)+`
`+d);let E=b+g+r,I=b+d+A,C=ml(a,a.VERTEX_SHADER,E),x=ml(a,a.FRAGMENT_SHADER,I);a.attachShader(p,C),a.attachShader(p,x),t.index0AttributeName!==void 0?a.bindAttribLocation(p,0,t.index0AttributeName):t.morphTargets===!0&&a.bindAttribLocation(p,0,"position"),a.linkProgram(p);function v(D){if(n.debug.checkShaderErrors){let R=a.getProgramInfoLog(p)||"",P=a.getShaderInfoLog(C)||"",G=a.getShaderInfoLog(x)||"",O=R.trim(),k=P.trim(),K=G.trim(),H=!0,ee=!0;if(a.getProgramParameter(p,a.LINK_STATUS)===!1)if(H=!1,typeof n.debug.onShaderError=="function")n.debug.onShaderError(a,p,C,x);else{let oe=Il(a,C,"vertex"),le=Il(a,x,"fragment");console.error("THREE.WebGLProgram: Shader Error "+a.getError()+" - VALIDATE_STATUS "+a.getProgramParameter(p,a.VALIDATE_STATUS)+`

Material Name: `+D.name+`
Material Type: `+D.type+`

Program Info Log: `+O+`
`+oe+`
`+le)}else O!==""?console.warn("THREE.WebGLProgram: Program Info Log:",O):(k===""||K==="")&&(ee=!1);ee&&(D.diagnostics={runnable:H,programLog:O,vertexShader:{log:k,prefix:g},fragmentShader:{log:K,prefix:d}})}a.deleteShader(C),a.deleteShader(x),_=new Vn(a,p),M=Im(a,p)}let _;this.getUniforms=function(){return _===void 0&&v(this),_};let M;this.getAttributes=function(){return M===void 0&&v(this),M};let B=t.rendererExtensionParallelShaderCompile===!1;return this.isReady=function(){return B===!1&&(B=a.getProgramParameter(p,hm)),B},this.destroy=function(){i.releaseStatesOfProgram(this),a.deleteProgram(p),this.program=void 0},this.type=t.shaderType,this.name=t.shaderName,this.id=lm++,this.cacheKey=e,this.usedTimes=1,this.program=p,this.vertexShader=C,this.fragmentShader=x,this}var Qm=0,ac=class{constructor(){this.shaderCache=new Map,this.materialCache=new Map}update(e){let t=e.vertexShader,i=e.fragmentShader,a=this._getShaderStage(t),s=this._getShaderStage(i),r=this._getShaderCacheForMaterial(e);return r.has(a)===!1&&(r.add(a),a.usedTimes++),r.has(s)===!1&&(r.add(s),s.usedTimes++),this}remove(e){let t=this.materialCache.get(e);for(let i of t)i.usedTimes--,i.usedTimes===0&&this.shaderCache.delete(i.code);return this.materialCache.delete(e),this}getVertexShaderID(e){return this._getShaderStage(e.vertexShader).id}getFragmentShaderID(e){return this._getShaderStage(e.fragmentShader).id}dispose(){this.shaderCache.clear(),this.materialCache.clear()}_getShaderCacheForMaterial(e){let t=this.materialCache,i=t.get(e);return i===void 0&&(i=new Set,t.set(e,i)),i}_getShaderStage(e){let t=this.shaderCache,i=t.get(e);return i===void 0&&(i=new sc(e),t.set(e,i)),i}},sc=class{constructor(e){this.id=Qm++,this.code=e,this.usedTimes=0}};function Tm(n,e,t,i,a,s,r){let A=new Tn,o=new ac,c=new Set,h=[],l=a.logarithmicDepthBuffer,m=a.vertexTextures,f=a.precision,u={MeshDepthMaterial:"depth",MeshDistanceMaterial:"distanceRGBA",MeshNormalMaterial:"normal",MeshBasicMaterial:"basic",MeshLambertMaterial:"lambert",MeshPhongMaterial:"phong",MeshToonMaterial:"toon",MeshStandardMaterial:"physical",MeshPhysicalMaterial:"physical",MeshMatcapMaterial:"matcap",LineBasicMaterial:"basic",LineDashedMaterial:"dashed",PointsMaterial:"points",ShadowMaterial:"shadow",SpriteMaterial:"sprite"};function p(M){return c.add(M),M===0?"uv":`uv${M}`}function g(M,B,D,R,P){let G=R.fog,O=P.geometry,k=M.isMeshStandardMaterial?R.environment:null,K=(M.isMeshStandardMaterial?t:e).get(M.envMap||k),H=K&&K.mapping===Pa?K.image.height:null,ee=u[M.type];M.precision!==null&&(f=a.getMaxPrecision(M.precision),f!==M.precision&&console.warn("THREE.WebGLProgram.getParameters:",M.precision,"not supported, using",f,"instead."));let oe=O.morphAttributes.position||O.morphAttributes.normal||O.morphAttributes.color,le=oe!==void 0?oe.length:0,Ee=0;O.morphAttributes.position!==void 0&&(Ee=1),O.morphAttributes.normal!==void 0&&(Ee=2),O.morphAttributes.color!==void 0&&(Ee=3);let Ue,Qe,Ce,j;if(ee){let $e=fi[ee];Ue=$e.vertexShader,Qe=$e.fragmentShader}else Ue=M.vertexShader,Qe=M.fragmentShader,o.update(M),Ce=o.getVertexShaderID(M),j=o.getFragmentShaderID(M);let J=n.getRenderTarget(),ge=n.state.buffers.depth.getReversed(),ye=P.isInstancedMesh===!0,Be=P.isBatchedMesh===!0,Ve=!!M.map,at=!!M.matcap,Q=!!K,ie=!!M.aoMap,Z=!!M.lightMap,X=!!M.bumpMap,Y=!!M.normalMap,de=!!M.displacementMap,ne=!!M.emissiveMap,fe=!!M.metalnessMap,Oe=!!M.roughnessMap,Le=M.anisotropy>0,w=M.clearcoat>0,y=M.dispersion>0,L=M.iridescence>0,q=M.sheen>0,te=M.transmission>0,W=Le&&!!M.anisotropyMap,De=w&&!!M.clearcoatMap,he=w&&!!M.clearcoatNormalMap,ve=w&&!!M.clearcoatRoughnessMap,we=L&&!!M.iridescenceMap,ae=L&&!!M.iridescenceThicknessMap,Ie=q&&!!M.sheenColorMap,Pe=q&&!!M.sheenRoughnessMap,Te=!!M.specularMap,me=!!M.specularColorMap,qe=!!M.specularIntensityMap,F=te&&!!M.transmissionMap,ce=te&&!!M.thicknessMap,ue=!!M.gradientMap,Me=!!M.alphaMap,se=M.alphaTest>0,$=!!M.alphaHash,_e=!!M.extensions,Ge=Mi;M.toneMapped&&(J===null||J.isXRRenderTarget===!0)&&(Ge=n.toneMapping);let st={shaderID:ee,shaderType:M.type,shaderName:M.name,vertexShader:Ue,fragmentShader:Qe,defines:M.defines,customVertexShaderID:Ce,customFragmentShaderID:j,isRawShaderMaterial:M.isRawShaderMaterial===!0,glslVersion:M.glslVersion,precision:f,batching:Be,batchingColor:Be&&P._colorsTexture!==null,instancing:ye,instancingColor:ye&&P.instanceColor!==null,instancingMorph:ye&&P.morphTexture!==null,supportsVertexTextures:m,outputColorSpace:J===null?n.outputColorSpace:J.isXRRenderTarget===!0?J.texture.colorSpace:Ji,alphaToCoverage:!!M.alphaToCoverage,map:Ve,matcap:at,envMap:Q,envMapMode:Q&&K.mapping,envMapCubeUVHeight:H,aoMap:ie,lightMap:Z,bumpMap:X,normalMap:Y,displacementMap:m&&de,emissiveMap:ne,normalMapObjectSpace:Y&&M.normalMapType===Oh,normalMapTangentSpace:Y&&M.normalMapType===eA,metalnessMap:fe,roughnessMap:Oe,anisotropy:Le,anisotropyMap:W,clearcoat:w,clearcoatMap:De,clearcoatNormalMap:he,clearcoatRoughnessMap:ve,dispersion:y,iridescence:L,iridescenceMap:we,iridescenceThicknessMap:ae,sheen:q,sheenColorMap:Ie,sheenRoughnessMap:Pe,specularMap:Te,specularColorMap:me,specularIntensityMap:qe,transmission:te,transmissionMap:F,thicknessMap:ce,gradientMap:ue,opaque:M.transparent===!1&&M.blending===Wi&&M.alphaToCoverage===!1,alphaMap:Me,alphaTest:se,alphaHash:$,combine:M.combine,mapUv:Ve&&p(M.map.channel),aoMapUv:ie&&p(M.aoMap.channel),lightMapUv:Z&&p(M.lightMap.channel),bumpMapUv:X&&p(M.bumpMap.channel),normalMapUv:Y&&p(M.normalMap.channel),displacementMapUv:de&&p(M.displacementMap.channel),emissiveMapUv:ne&&p(M.emissiveMap.channel),metalnessMapUv:fe&&p(M.metalnessMap.channel),roughnessMapUv:Oe&&p(M.roughnessMap.channel),anisotropyMapUv:W&&p(M.anisotropyMap.channel),clearcoatMapUv:De&&p(M.clearcoatMap.channel),clearcoatNormalMapUv:he&&p(M.clearcoatNormalMap.channel),clearcoatRoughnessMapUv:ve&&p(M.clearcoatRoughnessMap.channel),iridescenceMapUv:we&&p(M.iridescenceMap.channel),iridescenceThicknessMapUv:ae&&p(M.iridescenceThicknessMap.channel),sheenColorMapUv:Ie&&p(M.sheenColorMap.channel),sheenRoughnessMapUv:Pe&&p(M.sheenRoughnessMap.channel),specularMapUv:Te&&p(M.specularMap.channel),specularColorMapUv:me&&p(M.specularColorMap.channel),specularIntensityMapUv:qe&&p(M.specularIntensityMap.channel),transmissionMapUv:F&&p(M.transmissionMap.channel),thicknessMapUv:ce&&p(M.thicknessMap.channel),alphaMapUv:Me&&p(M.alphaMap.channel),vertexTangents:!!O.attributes.tangent&&(Y||Le),vertexColors:M.vertexColors,vertexAlphas:M.vertexColors===!0&&!!O.attributes.color&&O.attributes.color.itemSize===4,pointsUvs:P.isPoints===!0&&!!O.attributes.uv&&(Ve||Me),fog:!!G,useFog:M.fog===!0,fogExp2:!!G&&G.isFogExp2,flatShading:M.flatShading===!0&&M.wireframe===!1,sizeAttenuation:M.sizeAttenuation===!0,logarithmicDepthBuffer:l,reversedDepthBuffer:ge,skinning:P.isSkinnedMesh===!0,morphTargets:O.morphAttributes.position!==void 0,morphNormals:O.morphAttributes.normal!==void 0,morphColors:O.morphAttributes.color!==void 0,morphTargetsCount:le,morphTextureStride:Ee,numDirLights:B.directional.length,numPointLights:B.point.length,numSpotLights:B.spot.length,numSpotLightMaps:B.spotLightMap.length,numRectAreaLights:B.rectArea.length,numHemiLights:B.hemi.length,numDirLightShadows:B.directionalShadowMap.length,numPointLightShadows:B.pointShadowMap.length,numSpotLightShadows:B.spotShadowMap.length,numSpotLightShadowsWithMaps:B.numSpotLightShadowsWithMaps,numLightProbes:B.numLightProbes,numClippingPlanes:r.numPlanes,numClipIntersection:r.numIntersection,dithering:M.dithering,shadowMapEnabled:n.shadowMap.enabled&&D.length>0,shadowMapType:n.shadowMap.type,toneMapping:Ge,decodeVideoTexture:Ve&&M.map.isVideoTexture===!0&&Xe.getTransfer(M.map.colorSpace)===tt,decodeVideoTextureEmissive:ne&&M.emissiveMap.isVideoTexture===!0&&Xe.getTransfer(M.emissiveMap.colorSpace)===tt,premultipliedAlpha:M.premultipliedAlpha,doubleSided:M.side===di,flipSided:M.side===wt,useDepthPacking:M.depthPacking>=0,depthPacking:M.depthPacking||0,index0AttributeName:M.index0AttributeName,extensionClipCullDistance:_e&&M.extensions.clipCullDistance===!0&&i.has("WEBGL_clip_cull_distance"),extensionMultiDraw:(_e&&M.extensions.multiDraw===!0||Be)&&i.has("WEBGL_multi_draw"),rendererExtensionParallelShaderCompile:i.has("KHR_parallel_shader_compile"),customProgramCacheKey:M.customProgramCacheKey()};return st.vertexUv1s=c.has(1),st.vertexUv2s=c.has(2),st.vertexUv3s=c.has(3),c.clear(),st}function d(M){let B=[];if(M.shaderID?B.push(M.shaderID):(B.push(M.customVertexShaderID),B.push(M.customFragmentShaderID)),M.defines!==void 0)for(let D in M.defines)B.push(D),B.push(M.defines[D]);return M.isRawShaderMaterial===!1&&(b(B,M),E(B,M),B.push(n.outputColorSpace)),B.push(M.customProgramCacheKey),B.join()}function b(M,B){M.push(B.precision),M.push(B.outputColorSpace),M.push(B.envMapMode),M.push(B.envMapCubeUVHeight),M.push(B.mapUv),M.push(B.alphaMapUv),M.push(B.lightMapUv),M.push(B.aoMapUv),M.push(B.bumpMapUv),M.push(B.normalMapUv),M.push(B.displacementMapUv),M.push(B.emissiveMapUv),M.push(B.metalnessMapUv),M.push(B.roughnessMapUv),M.push(B.anisotropyMapUv),M.push(B.clearcoatMapUv),M.push(B.clearcoatNormalMapUv),M.push(B.clearcoatRoughnessMapUv),M.push(B.iridescenceMapUv),M.push(B.iridescenceThicknessMapUv),M.push(B.sheenColorMapUv),M.push(B.sheenRoughnessMapUv),M.push(B.specularMapUv),M.push(B.specularColorMapUv),M.push(B.specularIntensityMapUv),M.push(B.transmissionMapUv),M.push(B.thicknessMapUv),M.push(B.combine),M.push(B.fogExp2),M.push(B.sizeAttenuation),M.push(B.morphTargetsCount),M.push(B.morphAttributeCount),M.push(B.numDirLights),M.push(B.numPointLights),M.push(B.numSpotLights),M.push(B.numSpotLightMaps),M.push(B.numHemiLights),M.push(B.numRectAreaLights),M.push(B.numDirLightShadows),M.push(B.numPointLightShadows),M.push(B.numSpotLightShadows),M.push(B.numSpotLightShadowsWithMaps),M.push(B.numLightProbes),M.push(B.shadowMapType),M.push(B.toneMapping),M.push(B.numClippingPlanes),M.push(B.numClipIntersection),M.push(B.depthPacking)}function E(M,B){A.disableAll(),B.supportsVertexTextures&&A.enable(0),B.instancing&&A.enable(1),B.instancingColor&&A.enable(2),B.instancingMorph&&A.enable(3),B.matcap&&A.enable(4),B.envMap&&A.enable(5),B.normalMapObjectSpace&&A.enable(6),B.normalMapTangentSpace&&A.enable(7),B.clearcoat&&A.enable(8),B.iridescence&&A.enable(9),B.alphaTest&&A.enable(10),B.vertexColors&&A.enable(11),B.vertexAlphas&&A.enable(12),B.vertexUv1s&&A.enable(13),B.vertexUv2s&&A.enable(14),B.vertexUv3s&&A.enable(15),B.vertexTangents&&A.enable(16),B.anisotropy&&A.enable(17),B.alphaHash&&A.enable(18),B.batching&&A.enable(19),B.dispersion&&A.enable(20),B.batchingColor&&A.enable(21),B.gradientMap&&A.enable(22),M.push(A.mask),A.disableAll(),B.fog&&A.enable(0),B.useFog&&A.enable(1),B.flatShading&&A.enable(2),B.logarithmicDepthBuffer&&A.enable(3),B.reversedDepthBuffer&&A.enable(4),B.skinning&&A.enable(5),B.morphTargets&&A.enable(6),B.morphNormals&&A.enable(7),B.morphColors&&A.enable(8),B.premultipliedAlpha&&A.enable(9),B.shadowMapEnabled&&A.enable(10),B.doubleSided&&A.enable(11),B.flipSided&&A.enable(12),B.useDepthPacking&&A.enable(13),B.dithering&&A.enable(14),B.transmission&&A.enable(15),B.sheen&&A.enable(16),B.opaque&&A.enable(17),B.pointsUvs&&A.enable(18),B.decodeVideoTexture&&A.enable(19),B.decodeVideoTextureEmissive&&A.enable(20),B.alphaToCoverage&&A.enable(21),M.push(A.mask)}function I(M){let B=u[M.type],D;if(B){let R=fi[B];D=Xh.clone(R.uniforms)}else D=M.uniforms;return D}function C(M,B){let D;for(let R=0,P=h.length;R<P;R++){let G=h[R];if(G.cacheKey===B){D=G,++D.usedTimes;break}}return D===void 0&&(D=new Dm(n,B,M,s),h.push(D)),D}function x(M){if(--M.usedTimes===0){let B=h.indexOf(M);h[B]=h[h.length-1],h.pop(),M.destroy()}}function v(M){o.remove(M)}function _(){o.dispose()}return{getParameters:g,getProgramCacheKey:d,getUniforms:I,acquireProgram:C,releaseProgram:x,releaseShaderCache:v,programs:h,dispose:_}}function Rm(){let n=new WeakMap;function e(r){return n.has(r)}function t(r){let A=n.get(r);return A===void 0&&(A={},n.set(r,A)),A}function i(r){n.delete(r)}function a(r,A,o){n.get(r)[A]=o}function s(){n=new WeakMap}return{has:e,get:t,remove:i,update:a,dispose:s}}function Fm(n,e){return n.groupOrder!==e.groupOrder?n.groupOrder-e.groupOrder:n.renderOrder!==e.renderOrder?n.renderOrder-e.renderOrder:n.material.id!==e.material.id?n.material.id-e.material.id:n.z!==e.z?n.z-e.z:n.id-e.id}function xl(n,e){return n.groupOrder!==e.groupOrder?n.groupOrder-e.groupOrder:n.renderOrder!==e.renderOrder?n.renderOrder-e.renderOrder:n.z!==e.z?e.z-n.z:n.id-e.id}function Ml(){let n=[],e=0,t=[],i=[],a=[];function s(){e=0,t.length=0,i.length=0,a.length=0}function r(l,m,f,u,p,g){let d=n[e];return d===void 0?(d={id:l.id,object:l,geometry:m,material:f,groupOrder:u,renderOrder:l.renderOrder,z:p,group:g},n[e]=d):(d.id=l.id,d.object=l,d.geometry=m,d.material=f,d.groupOrder=u,d.renderOrder=l.renderOrder,d.z=p,d.group=g),e++,d}function A(l,m,f,u,p,g){let d=r(l,m,f,u,p,g);f.transmission>0?i.push(d):f.transparent===!0?a.push(d):t.push(d)}function o(l,m,f,u,p,g){let d=r(l,m,f,u,p,g);f.transmission>0?i.unshift(d):f.transparent===!0?a.unshift(d):t.unshift(d)}function c(l,m){t.length>1&&t.sort(l||Fm),i.length>1&&i.sort(m||xl),a.length>1&&a.sort(m||xl)}function h(){for(let l=e,m=n.length;l<m;l++){let f=n[l];if(f.id===null)break;f.id=null,f.object=null,f.geometry=null,f.material=null,f.group=null}}return{opaque:t,transmissive:i,transparent:a,init:s,push:A,unshift:o,finish:h,sort:c}}function Um(){let n=new WeakMap;function e(i,a){let s=n.get(i),r;return s===void 0?(r=new Ml,n.set(i,[r])):a>=s.length?(r=new Ml,s.push(r)):r=s[a],r}function t(){n=new WeakMap}return{get:e,dispose:t}}function Nm(){let n={};return{get:function(e){if(n[e.id]!==void 0)return n[e.id];let t;switch(e.type){case"DirectionalLight":t={direction:new T,color:new He};break;case"SpotLight":t={position:new T,direction:new T,color:new He,distance:0,coneCos:0,penumbraCos:0,decay:0};break;case"PointLight":t={position:new T,color:new He,distance:0,decay:0};break;case"HemisphereLight":t={direction:new T,skyColor:new He,groundColor:new He};break;case"RectAreaLight":t={color:new He,position:new T,halfWidth:new T,halfHeight:new T};break}return n[e.id]=t,t}}}function Pm(){let n={};return{get:function(e){if(n[e.id]!==void 0)return n[e.id];let t;switch(e.type){case"DirectionalLight":t={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new Ae};break;case"SpotLight":t={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new Ae};break;case"PointLight":t={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new Ae,shadowCameraNear:1,shadowCameraFar:1e3};break}return n[e.id]=t,t}}}var km=0;function Lm(n,e){return(e.castShadow?2:0)-(n.castShadow?2:0)+(e.map?1:0)-(n.map?1:0)}function Om(n){let e=new Nm,t=Pm(),i={version:0,hash:{directionalLength:-1,pointLength:-1,spotLength:-1,rectAreaLength:-1,hemiLength:-1,numDirectionalShadows:-1,numPointShadows:-1,numSpotShadows:-1,numSpotMaps:-1,numLightProbes:-1},ambient:[0,0,0],probe:[],directional:[],directionalShadow:[],directionalShadowMap:[],directionalShadowMatrix:[],spot:[],spotLightMap:[],spotShadow:[],spotShadowMap:[],spotLightMatrix:[],rectArea:[],rectAreaLTC1:null,rectAreaLTC2:null,point:[],pointShadow:[],pointShadowMap:[],pointShadowMatrix:[],hemi:[],numSpotLightShadowsWithMaps:0,numLightProbes:0};for(let c=0;c<9;c++)i.probe.push(new T);let a=new T,s=new Ke,r=new Ke;function A(c){let h=0,l=0,m=0;for(let M=0;M<9;M++)i.probe[M].set(0,0,0);let f=0,u=0,p=0,g=0,d=0,b=0,E=0,I=0,C=0,x=0,v=0;c.sort(Lm);for(let M=0,B=c.length;M<B;M++){let D=c[M],R=D.color,P=D.intensity,G=D.distance,O=D.shadow&&D.shadow.map?D.shadow.map.texture:null;if(D.isAmbientLight)h+=R.r*P,l+=R.g*P,m+=R.b*P;else if(D.isLightProbe){for(let k=0;k<9;k++)i.probe[k].addScaledVector(D.sh.coefficients[k],P);v++}else if(D.isDirectionalLight){let k=e.get(D);if(k.color.copy(D.color).multiplyScalar(D.intensity),D.castShadow){let K=D.shadow,H=t.get(D);H.shadowIntensity=K.intensity,H.shadowBias=K.bias,H.shadowNormalBias=K.normalBias,H.shadowRadius=K.radius,H.shadowMapSize=K.mapSize,i.directionalShadow[f]=H,i.directionalShadowMap[f]=O,i.directionalShadowMatrix[f]=D.shadow.matrix,b++}i.directional[f]=k,f++}else if(D.isSpotLight){let k=e.get(D);k.position.setFromMatrixPosition(D.matrixWorld),k.color.copy(R).multiplyScalar(P),k.distance=G,k.coneCos=Math.cos(D.angle),k.penumbraCos=Math.cos(D.angle*(1-D.penumbra)),k.decay=D.decay,i.spot[p]=k;let K=D.shadow;if(D.map&&(i.spotLightMap[C]=D.map,C++,K.updateMatrices(D),D.castShadow&&x++),i.spotLightMatrix[p]=K.matrix,D.castShadow){let H=t.get(D);H.shadowIntensity=K.intensity,H.shadowBias=K.bias,H.shadowNormalBias=K.normalBias,H.shadowRadius=K.radius,H.shadowMapSize=K.mapSize,i.spotShadow[p]=H,i.spotShadowMap[p]=O,I++}p++}else if(D.isRectAreaLight){let k=e.get(D);k.color.copy(R).multiplyScalar(P),k.halfWidth.set(D.width*.5,0,0),k.halfHeight.set(0,D.height*.5,0),i.rectArea[g]=k,g++}else if(D.isPointLight){let k=e.get(D);if(k.color.copy(D.color).multiplyScalar(D.intensity),k.distance=D.distance,k.decay=D.decay,D.castShadow){let K=D.shadow,H=t.get(D);H.shadowIntensity=K.intensity,H.shadowBias=K.bias,H.shadowNormalBias=K.normalBias,H.shadowRadius=K.radius,H.shadowMapSize=K.mapSize,H.shadowCameraNear=K.camera.near,H.shadowCameraFar=K.camera.far,i.pointShadow[u]=H,i.pointShadowMap[u]=O,i.pointShadowMatrix[u]=D.shadow.matrix,E++}i.point[u]=k,u++}else if(D.isHemisphereLight){let k=e.get(D);k.skyColor.copy(D.color).multiplyScalar(P),k.groundColor.copy(D.groundColor).multiplyScalar(P),i.hemi[d]=k,d++}}g>0&&(n.has("OES_texture_float_linear")===!0?(i.rectAreaLTC1=pe.LTC_FLOAT_1,i.rectAreaLTC2=pe.LTC_FLOAT_2):(i.rectAreaLTC1=pe.LTC_HALF_1,i.rectAreaLTC2=pe.LTC_HALF_2)),i.ambient[0]=h,i.ambient[1]=l,i.ambient[2]=m;let _=i.hash;(_.directionalLength!==f||_.pointLength!==u||_.spotLength!==p||_.rectAreaLength!==g||_.hemiLength!==d||_.numDirectionalShadows!==b||_.numPointShadows!==E||_.numSpotShadows!==I||_.numSpotMaps!==C||_.numLightProbes!==v)&&(i.directional.length=f,i.spot.length=p,i.rectArea.length=g,i.point.length=u,i.hemi.length=d,i.directionalShadow.length=b,i.directionalShadowMap.length=b,i.pointShadow.length=E,i.pointShadowMap.length=E,i.spotShadow.length=I,i.spotShadowMap.length=I,i.directionalShadowMatrix.length=b,i.pointShadowMatrix.length=E,i.spotLightMatrix.length=I+C-x,i.spotLightMap.length=C,i.numSpotLightShadowsWithMaps=x,i.numLightProbes=v,_.directionalLength=f,_.pointLength=u,_.spotLength=p,_.rectAreaLength=g,_.hemiLength=d,_.numDirectionalShadows=b,_.numPointShadows=E,_.numSpotShadows=I,_.numSpotMaps=C,_.numLightProbes=v,i.version=km++)}function o(c,h){let l=0,m=0,f=0,u=0,p=0,g=h.matrixWorldInverse;for(let d=0,b=c.length;d<b;d++){let E=c[d];if(E.isDirectionalLight){let I=i.directional[l];I.direction.setFromMatrixPosition(E.matrixWorld),a.setFromMatrixPosition(E.target.matrixWorld),I.direction.sub(a),I.direction.transformDirection(g),l++}else if(E.isSpotLight){let I=i.spot[f];I.position.setFromMatrixPosition(E.matrixWorld),I.position.applyMatrix4(g),I.direction.setFromMatrixPosition(E.matrixWorld),a.setFromMatrixPosition(E.target.matrixWorld),I.direction.sub(a),I.direction.transformDirection(g),f++}else if(E.isRectAreaLight){let I=i.rectArea[u];I.position.setFromMatrixPosition(E.matrixWorld),I.position.applyMatrix4(g),r.identity(),s.copy(E.matrixWorld),s.premultiply(g),r.extractRotation(s),I.halfWidth.set(E.width*.5,0,0),I.halfHeight.set(0,E.height*.5,0),I.halfWidth.applyMatrix4(r),I.halfHeight.applyMatrix4(r),u++}else if(E.isPointLight){let I=i.point[m];I.position.setFromMatrixPosition(E.matrixWorld),I.position.applyMatrix4(g),m++}else if(E.isHemisphereLight){let I=i.hemi[p];I.direction.setFromMatrixPosition(E.matrixWorld),I.direction.transformDirection(g),p++}}}return{setup:A,setupView:o,state:i}}function Sl(n){let e=new Om(n),t=[],i=[];function a(h){c.camera=h,t.length=0,i.length=0}function s(h){t.push(h)}function r(h){i.push(h)}function A(){e.setup(t)}function o(h){e.setupView(t,h)}let c={lightsArray:t,shadowsArray:i,camera:null,lights:e,transmissionRenderTarget:{}};return{init:a,state:c,setupLights:A,setupLightsView:o,pushLight:s,pushShadow:r}}function Gm(n){let e=new WeakMap;function t(a,s=0){let r=e.get(a),A;return r===void 0?(A=new Sl(n),e.set(a,[A])):s>=r.length?(A=new Sl(n),r.push(A)):A=r[s],A}function i(){e=new WeakMap}return{get:t,dispose:i}}var Hm=`void main() {
	gl_Position = vec4( position, 1.0 );
}`,zm=`uniform sampler2D shadow_pass;
uniform vec2 resolution;
uniform float radius;
#include <packing>
void main() {
	const float samples = float( VSM_SAMPLES );
	float mean = 0.0;
	float squared_mean = 0.0;
	float uvStride = samples <= 1.0 ? 0.0 : 2.0 / ( samples - 1.0 );
	float uvStart = samples <= 1.0 ? 0.0 : - 1.0;
	for ( float i = 0.0; i < samples; i ++ ) {
		float uvOffset = uvStart + i * uvStride;
		#ifdef HORIZONTAL_PASS
			vec2 distribution = unpackRGBATo2Half( texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( uvOffset, 0.0 ) * radius ) / resolution ) );
			mean += distribution.x;
			squared_mean += distribution.y * distribution.y + distribution.x * distribution.x;
		#else
			float depth = unpackRGBAToDepth( texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( 0.0, uvOffset ) * radius ) / resolution ) );
			mean += depth;
			squared_mean += depth * depth;
		#endif
	}
	mean = mean / samples;
	squared_mean = squared_mean / samples;
	float std_dev = sqrt( squared_mean - mean * mean );
	gl_FragColor = pack2HalfToRGBA( vec2( mean, std_dev ) );
}`;function Vm(n,e,t){let i=new Un,a=new Ae,s=new Ae,r=new lt,A=new Ys({depthPacking:Lh}),o=new Xs,c={},h=t.maxTextureSize,l={[yi]:wt,[wt]:yi,[di]:di},m=new $t({defines:{VSM_SAMPLES:8},uniforms:{shadow_pass:{value:null},resolution:{value:new Ae},radius:{value:4}},vertexShader:Hm,fragmentShader:zm}),f=m.clone();f.defines.HORIZONTAL_PASS=1;let u=new ut;u.setAttribute("position",new vt(new Float32Array([-1,-1,.5,3,-1,.5,-1,3,.5]),3));let p=new Qt(u,m),g=this;this.enabled=!1,this.autoUpdate=!0,this.needsUpdate=!1,this.type=vo;let d=this.type;this.render=function(x,v,_){if(g.enabled===!1||g.autoUpdate===!1&&g.needsUpdate===!1||x.length===0)return;let M=n.getRenderTarget(),B=n.getActiveCubeFace(),D=n.getActiveMipmapLevel(),R=n.state;R.setBlending(xi),R.buffers.depth.getReversed()===!0?R.buffers.color.setClear(0,0,0,0):R.buffers.color.setClear(1,1,1,1),R.buffers.depth.setTest(!0),R.setScissorTest(!1);let P=d!==li&&this.type===li,G=d===li&&this.type!==li;for(let O=0,k=x.length;O<k;O++){let K=x[O],H=K.shadow;if(H===void 0){console.warn("THREE.WebGLShadowMap:",K,"has no shadow.");continue}if(H.autoUpdate===!1&&H.needsUpdate===!1)continue;a.copy(H.mapSize);let ee=H.getFrameExtents();if(a.multiply(ee),s.copy(H.mapSize),(a.x>h||a.y>h)&&(a.x>h&&(s.x=Math.floor(h/ee.x),a.x=s.x*ee.x,H.mapSize.x=s.x),a.y>h&&(s.y=Math.floor(h/ee.y),a.y=s.y*ee.y,H.mapSize.y=s.y)),H.map===null||P===!0||G===!0){let le=this.type!==li?{minFilter:Dt,magFilter:Dt}:{};H.map!==null&&H.map.dispose(),H.map=new oi(a.x,a.y,le),H.map.texture.name=K.name+".shadowMap",H.camera.updateProjectionMatrix()}n.setRenderTarget(H.map),n.clear();let oe=H.getViewportCount();for(let le=0;le<oe;le++){let Ee=H.getViewport(le);r.set(s.x*Ee.x,s.y*Ee.y,s.x*Ee.z,s.y*Ee.w),R.viewport(r),H.updateMatrices(K,le),i=H.getFrustum(),I(v,_,H.camera,K,this.type)}H.isPointLightShadow!==!0&&this.type===li&&b(H,_),H.needsUpdate=!1}d=this.type,g.needsUpdate=!1,n.setRenderTarget(M,B,D)};function b(x,v){let _=e.update(p);m.defines.VSM_SAMPLES!==x.blurSamples&&(m.defines.VSM_SAMPLES=x.blurSamples,f.defines.VSM_SAMPLES=x.blurSamples,m.needsUpdate=!0,f.needsUpdate=!0),x.mapPass===null&&(x.mapPass=new oi(a.x,a.y)),m.uniforms.shadow_pass.value=x.map.texture,m.uniforms.resolution.value=x.mapSize,m.uniforms.radius.value=x.radius,n.setRenderTarget(x.mapPass),n.clear(),n.renderBufferDirect(v,null,_,m,p,null),f.uniforms.shadow_pass.value=x.mapPass.texture,f.uniforms.resolution.value=x.mapSize,f.uniforms.radius.value=x.radius,n.setRenderTarget(x.map),n.clear(),n.renderBufferDirect(v,null,_,f,p,null)}function E(x,v,_,M){let B=null,D=_.isPointLight===!0?x.customDistanceMaterial:x.customDepthMaterial;if(D!==void 0)B=D;else if(B=_.isPointLight===!0?o:A,n.localClippingEnabled&&v.clipShadows===!0&&Array.isArray(v.clippingPlanes)&&v.clippingPlanes.length!==0||v.displacementMap&&v.displacementScale!==0||v.alphaMap&&v.alphaTest>0||v.map&&v.alphaTest>0||v.alphaToCoverage===!0){let R=B.uuid,P=v.uuid,G=c[R];G===void 0&&(G={},c[R]=G);let O=G[P];O===void 0&&(O=B.clone(),G[P]=O,v.addEventListener("dispose",C)),B=O}if(B.visible=v.visible,B.wireframe=v.wireframe,M===li?B.side=v.shadowSide!==null?v.shadowSide:v.side:B.side=v.shadowSide!==null?v.shadowSide:l[v.side],B.alphaMap=v.alphaMap,B.alphaTest=v.alphaToCoverage===!0?.5:v.alphaTest,B.map=v.map,B.clipShadows=v.clipShadows,B.clippingPlanes=v.clippingPlanes,B.clipIntersection=v.clipIntersection,B.displacementMap=v.displacementMap,B.displacementScale=v.displacementScale,B.displacementBias=v.displacementBias,B.wireframeLinewidth=v.wireframeLinewidth,B.linewidth=v.linewidth,_.isPointLight===!0&&B.isMeshDistanceMaterial===!0){let R=n.properties.get(B);R.light=_}return B}function I(x,v,_,M,B){if(x.visible===!1)return;if(x.layers.test(v.layers)&&(x.isMesh||x.isLine||x.isPoints)&&(x.castShadow||x.receiveShadow&&B===li)&&(!x.frustumCulled||i.intersectsObject(x))){x.modelViewMatrix.multiplyMatrices(_.matrixWorldInverse,x.matrixWorld);let P=e.update(x),G=x.material;if(Array.isArray(G)){let O=P.groups;for(let k=0,K=O.length;k<K;k++){let H=O[k],ee=G[H.materialIndex];if(ee&&ee.visible){let oe=E(x,ee,M,B);x.onBeforeShadow(n,x,v,_,P,oe,H),n.renderBufferDirect(_,null,P,oe,x,H),x.onAfterShadow(n,x,v,_,P,oe,H)}}}else if(G.visible){let O=E(x,G,M,B);x.onBeforeShadow(n,x,v,_,P,O,null),n.renderBufferDirect(_,null,P,O,x,null),x.onAfterShadow(n,x,v,_,P,O,null)}}let R=x.children;for(let P=0,G=R.length;P<G;P++)I(R[P],v,_,M,B)}function C(x){x.target.removeEventListener("dispose",C);for(let _ in c){let M=c[_],B=x.target.uuid;B in M&&(M[B].dispose(),delete M[B])}}}var qm={[or]:cr,[hr]:fr,[lr]:ur,[Ki]:dr,[cr]:or,[fr]:hr,[ur]:lr,[dr]:Ki};function jm(n,e){function t(){let F=!1,ce=new lt,ue=null,Me=new lt(0,0,0,0);return{setMask:function(se){ue!==se&&!F&&(n.colorMask(se,se,se,se),ue=se)},setLocked:function(se){F=se},setClear:function(se,$,_e,Ge,st){st===!0&&(se*=Ge,$*=Ge,_e*=Ge),ce.set(se,$,_e,Ge),Me.equals(ce)===!1&&(n.clearColor(se,$,_e,Ge),Me.copy(ce))},reset:function(){F=!1,ue=null,Me.set(-1,0,0,0)}}}function i(){let F=!1,ce=!1,ue=null,Me=null,se=null;return{setReversed:function($){if(ce!==$){let _e=e.get("EXT_clip_control");$?_e.clipControlEXT(_e.LOWER_LEFT_EXT,_e.ZERO_TO_ONE_EXT):_e.clipControlEXT(_e.LOWER_LEFT_EXT,_e.NEGATIVE_ONE_TO_ONE_EXT),ce=$;let Ge=se;se=null,this.setClear(Ge)}},getReversed:function(){return ce},setTest:function($){$?J(n.DEPTH_TEST):ge(n.DEPTH_TEST)},setMask:function($){ue!==$&&!F&&(n.depthMask($),ue=$)},setFunc:function($){if(ce&&($=qm[$]),Me!==$){switch($){case or:n.depthFunc(n.NEVER);break;case cr:n.depthFunc(n.ALWAYS);break;case hr:n.depthFunc(n.LESS);break;case Ki:n.depthFunc(n.LEQUAL);break;case lr:n.depthFunc(n.EQUAL);break;case dr:n.depthFunc(n.GEQUAL);break;case fr:n.depthFunc(n.GREATER);break;case ur:n.depthFunc(n.NOTEQUAL);break;default:n.depthFunc(n.LEQUAL)}Me=$}},setLocked:function($){F=$},setClear:function($){se!==$&&(ce&&($=1-$),n.clearDepth($),se=$)},reset:function(){F=!1,ue=null,Me=null,se=null,ce=!1}}}function a(){let F=!1,ce=null,ue=null,Me=null,se=null,$=null,_e=null,Ge=null,st=null;return{setTest:function($e){F||($e?J(n.STENCIL_TEST):ge(n.STENCIL_TEST))},setMask:function($e){ce!==$e&&!F&&(n.stencilMask($e),ce=$e)},setFunc:function($e,ui,ni){(ue!==$e||Me!==ui||se!==ni)&&(n.stencilFunc($e,ui,ni),ue=$e,Me=ui,se=ni)},setOp:function($e,ui,ni){($!==$e||_e!==ui||Ge!==ni)&&(n.stencilOp($e,ui,ni),$=$e,_e=ui,Ge=ni)},setLocked:function($e){F=$e},setClear:function($e){st!==$e&&(n.clearStencil($e),st=$e)},reset:function(){F=!1,ce=null,ue=null,Me=null,se=null,$=null,_e=null,Ge=null,st=null}}}let s=new t,r=new i,A=new a,o=new WeakMap,c=new WeakMap,h={},l={},m=new WeakMap,f=[],u=null,p=!1,g=null,d=null,b=null,E=null,I=null,C=null,x=null,v=new He(0,0,0),_=0,M=!1,B=null,D=null,R=null,P=null,G=null,O=n.getParameter(n.MAX_COMBINED_TEXTURE_IMAGE_UNITS),k=!1,K=0,H=n.getParameter(n.VERSION);H.indexOf("WebGL")!==-1?(K=parseFloat(/^WebGL (\d)/.exec(H)[1]),k=K>=1):H.indexOf("OpenGL ES")!==-1&&(K=parseFloat(/^OpenGL ES (\d)/.exec(H)[1]),k=K>=2);let ee=null,oe={},le=n.getParameter(n.SCISSOR_BOX),Ee=n.getParameter(n.VIEWPORT),Ue=new lt().fromArray(le),Qe=new lt().fromArray(Ee);function Ce(F,ce,ue,Me){let se=new Uint8Array(4),$=n.createTexture();n.bindTexture(F,$),n.texParameteri(F,n.TEXTURE_MIN_FILTER,n.NEAREST),n.texParameteri(F,n.TEXTURE_MAG_FILTER,n.NEAREST);for(let _e=0;_e<ue;_e++)F===n.TEXTURE_3D||F===n.TEXTURE_2D_ARRAY?n.texImage3D(ce,0,n.RGBA,1,1,Me,0,n.RGBA,n.UNSIGNED_BYTE,se):n.texImage2D(ce+_e,0,n.RGBA,1,1,0,n.RGBA,n.UNSIGNED_BYTE,se);return $}let j={};j[n.TEXTURE_2D]=Ce(n.TEXTURE_2D,n.TEXTURE_2D,1),j[n.TEXTURE_CUBE_MAP]=Ce(n.TEXTURE_CUBE_MAP,n.TEXTURE_CUBE_MAP_POSITIVE_X,6),j[n.TEXTURE_2D_ARRAY]=Ce(n.TEXTURE_2D_ARRAY,n.TEXTURE_2D_ARRAY,1,1),j[n.TEXTURE_3D]=Ce(n.TEXTURE_3D,n.TEXTURE_3D,1,1),s.setClear(0,0,0,1),r.setClear(1),A.setClear(0),J(n.DEPTH_TEST),r.setFunc(Ki),X(!1),Y(So),J(n.CULL_FACE),ie(xi);function J(F){h[F]!==!0&&(n.enable(F),h[F]=!0)}function ge(F){h[F]!==!1&&(n.disable(F),h[F]=!1)}function ye(F,ce){return l[F]!==ce?(n.bindFramebuffer(F,ce),l[F]=ce,F===n.DRAW_FRAMEBUFFER&&(l[n.FRAMEBUFFER]=ce),F===n.FRAMEBUFFER&&(l[n.DRAW_FRAMEBUFFER]=ce),!0):!1}function Be(F,ce){let ue=f,Me=!1;if(F){ue=m.get(ce),ue===void 0&&(ue=[],m.set(ce,ue));let se=F.textures;if(ue.length!==se.length||ue[0]!==n.COLOR_ATTACHMENT0){for(let $=0,_e=se.length;$<_e;$++)ue[$]=n.COLOR_ATTACHMENT0+$;ue.length=se.length,Me=!0}}else ue[0]!==n.BACK&&(ue[0]=n.BACK,Me=!0);Me&&n.drawBuffers(ue)}function Ve(F){return u!==F?(n.useProgram(F),u=F,!0):!1}let at={[Fi]:n.FUNC_ADD,[lh]:n.FUNC_SUBTRACT,[dh]:n.FUNC_REVERSE_SUBTRACT};at[fh]=n.MIN,at[uh]=n.MAX;let Q={[gh]:n.ZERO,[ph]:n.ONE,[mh]:n.SRC_COLOR,[xs]:n.SRC_ALPHA,[Bh]:n.SRC_ALPHA_SATURATE,[Ch]:n.DST_COLOR,[Ih]:n.DST_ALPHA,[bh]:n.ONE_MINUS_SRC_COLOR,[Ms]:n.ONE_MINUS_SRC_ALPHA,[yh]:n.ONE_MINUS_DST_COLOR,[Eh]:n.ONE_MINUS_DST_ALPHA,[xh]:n.CONSTANT_COLOR,[Mh]:n.ONE_MINUS_CONSTANT_COLOR,[Sh]:n.CONSTANT_ALPHA,[vh]:n.ONE_MINUS_CONSTANT_ALPHA};function ie(F,ce,ue,Me,se,$,_e,Ge,st,$e){if(F===xi){p===!0&&(ge(n.BLEND),p=!1);return}if(p===!1&&(J(n.BLEND),p=!0),F!==hh){if(F!==g||$e!==M){if((d!==Fi||I!==Fi)&&(n.blendEquation(n.FUNC_ADD),d=Fi,I=Fi),$e)switch(F){case Wi:n.blendFuncSeparate(n.ONE,n.ONE_MINUS_SRC_ALPHA,n.ONE,n.ONE_MINUS_SRC_ALPHA);break;case wo:n.blendFunc(n.ONE,n.ONE);break;case _o:n.blendFuncSeparate(n.ZERO,n.ONE_MINUS_SRC_COLOR,n.ZERO,n.ONE);break;case Do:n.blendFuncSeparate(n.DST_COLOR,n.ONE_MINUS_SRC_ALPHA,n.ZERO,n.ONE);break;default:console.error("THREE.WebGLState: Invalid blending: ",F);break}else switch(F){case Wi:n.blendFuncSeparate(n.SRC_ALPHA,n.ONE_MINUS_SRC_ALPHA,n.ONE,n.ONE_MINUS_SRC_ALPHA);break;case wo:n.blendFuncSeparate(n.SRC_ALPHA,n.ONE,n.ONE,n.ONE);break;case _o:console.error("THREE.WebGLState: SubtractiveBlending requires material.premultipliedAlpha = true");break;case Do:console.error("THREE.WebGLState: MultiplyBlending requires material.premultipliedAlpha = true");break;default:console.error("THREE.WebGLState: Invalid blending: ",F);break}b=null,E=null,C=null,x=null,v.set(0,0,0),_=0,g=F,M=$e}return}se=se||ce,$=$||ue,_e=_e||Me,(ce!==d||se!==I)&&(n.blendEquationSeparate(at[ce],at[se]),d=ce,I=se),(ue!==b||Me!==E||$!==C||_e!==x)&&(n.blendFuncSeparate(Q[ue],Q[Me],Q[$],Q[_e]),b=ue,E=Me,C=$,x=_e),(Ge.equals(v)===!1||st!==_)&&(n.blendColor(Ge.r,Ge.g,Ge.b,st),v.copy(Ge),_=st),g=F,M=!1}function Z(F,ce){F.side===di?ge(n.CULL_FACE):J(n.CULL_FACE);let ue=F.side===wt;ce&&(ue=!ue),X(ue),F.blending===Wi&&F.transparent===!1?ie(xi):ie(F.blending,F.blendEquation,F.blendSrc,F.blendDst,F.blendEquationAlpha,F.blendSrcAlpha,F.blendDstAlpha,F.blendColor,F.blendAlpha,F.premultipliedAlpha),r.setFunc(F.depthFunc),r.setTest(F.depthTest),r.setMask(F.depthWrite),s.setMask(F.colorWrite);let Me=F.stencilWrite;A.setTest(Me),Me&&(A.setMask(F.stencilWriteMask),A.setFunc(F.stencilFunc,F.stencilRef,F.stencilFuncMask),A.setOp(F.stencilFail,F.stencilZFail,F.stencilZPass)),ne(F.polygonOffset,F.polygonOffsetFactor,F.polygonOffsetUnits),F.alphaToCoverage===!0?J(n.SAMPLE_ALPHA_TO_COVERAGE):ge(n.SAMPLE_ALPHA_TO_COVERAGE)}function X(F){B!==F&&(F?n.frontFace(n.CW):n.frontFace(n.CCW),B=F)}function Y(F){F!==Ah?(J(n.CULL_FACE),F!==D&&(F===So?n.cullFace(n.BACK):F===oh?n.cullFace(n.FRONT):n.cullFace(n.FRONT_AND_BACK))):ge(n.CULL_FACE),D=F}function de(F){F!==R&&(k&&n.lineWidth(F),R=F)}function ne(F,ce,ue){F?(J(n.POLYGON_OFFSET_FILL),(P!==ce||G!==ue)&&(n.polygonOffset(ce,ue),P=ce,G=ue)):ge(n.POLYGON_OFFSET_FILL)}function fe(F){F?J(n.SCISSOR_TEST):ge(n.SCISSOR_TEST)}function Oe(F){F===void 0&&(F=n.TEXTURE0+O-1),ee!==F&&(n.activeTexture(F),ee=F)}function Le(F,ce,ue){ue===void 0&&(ee===null?ue=n.TEXTURE0+O-1:ue=ee);let Me=oe[ue];Me===void 0&&(Me={type:void 0,texture:void 0},oe[ue]=Me),(Me.type!==F||Me.texture!==ce)&&(ee!==ue&&(n.activeTexture(ue),ee=ue),n.bindTexture(F,ce||j[F]),Me.type=F,Me.texture=ce)}function w(){let F=oe[ee];F!==void 0&&F.type!==void 0&&(n.bindTexture(F.type,null),F.type=void 0,F.texture=void 0)}function y(){try{n.compressedTexImage2D(...arguments)}catch(F){console.error("THREE.WebGLState:",F)}}function L(){try{n.compressedTexImage3D(...arguments)}catch(F){console.error("THREE.WebGLState:",F)}}function q(){try{n.texSubImage2D(...arguments)}catch(F){console.error("THREE.WebGLState:",F)}}function te(){try{n.texSubImage3D(...arguments)}catch(F){console.error("THREE.WebGLState:",F)}}function W(){try{n.compressedTexSubImage2D(...arguments)}catch(F){console.error("THREE.WebGLState:",F)}}function De(){try{n.compressedTexSubImage3D(...arguments)}catch(F){console.error("THREE.WebGLState:",F)}}function he(){try{n.texStorage2D(...arguments)}catch(F){console.error("THREE.WebGLState:",F)}}function ve(){try{n.texStorage3D(...arguments)}catch(F){console.error("THREE.WebGLState:",F)}}function we(){try{n.texImage2D(...arguments)}catch(F){console.error("THREE.WebGLState:",F)}}function ae(){try{n.texImage3D(...arguments)}catch(F){console.error("THREE.WebGLState:",F)}}function Ie(F){Ue.equals(F)===!1&&(n.scissor(F.x,F.y,F.z,F.w),Ue.copy(F))}function Pe(F){Qe.equals(F)===!1&&(n.viewport(F.x,F.y,F.z,F.w),Qe.copy(F))}function Te(F,ce){let ue=c.get(ce);ue===void 0&&(ue=new WeakMap,c.set(ce,ue));let Me=ue.get(F);Me===void 0&&(Me=n.getUniformBlockIndex(ce,F.name),ue.set(F,Me))}function me(F,ce){let Me=c.get(ce).get(F);o.get(ce)!==Me&&(n.uniformBlockBinding(ce,Me,F.__bindingPointIndex),o.set(ce,Me))}function qe(){n.disable(n.BLEND),n.disable(n.CULL_FACE),n.disable(n.DEPTH_TEST),n.disable(n.POLYGON_OFFSET_FILL),n.disable(n.SCISSOR_TEST),n.disable(n.STENCIL_TEST),n.disable(n.SAMPLE_ALPHA_TO_COVERAGE),n.blendEquation(n.FUNC_ADD),n.blendFunc(n.ONE,n.ZERO),n.blendFuncSeparate(n.ONE,n.ZERO,n.ONE,n.ZERO),n.blendColor(0,0,0,0),n.colorMask(!0,!0,!0,!0),n.clearColor(0,0,0,0),n.depthMask(!0),n.depthFunc(n.LESS),r.setReversed(!1),n.clearDepth(1),n.stencilMask(4294967295),n.stencilFunc(n.ALWAYS,0,4294967295),n.stencilOp(n.KEEP,n.KEEP,n.KEEP),n.clearStencil(0),n.cullFace(n.BACK),n.frontFace(n.CCW),n.polygonOffset(0,0),n.activeTexture(n.TEXTURE0),n.bindFramebuffer(n.FRAMEBUFFER,null),n.bindFramebuffer(n.DRAW_FRAMEBUFFER,null),n.bindFramebuffer(n.READ_FRAMEBUFFER,null),n.useProgram(null),n.lineWidth(1),n.scissor(0,0,n.canvas.width,n.canvas.height),n.viewport(0,0,n.canvas.width,n.canvas.height),h={},ee=null,oe={},l={},m=new WeakMap,f=[],u=null,p=!1,g=null,d=null,b=null,E=null,I=null,C=null,x=null,v=new He(0,0,0),_=0,M=!1,B=null,D=null,R=null,P=null,G=null,Ue.set(0,0,n.canvas.width,n.canvas.height),Qe.set(0,0,n.canvas.width,n.canvas.height),s.reset(),r.reset(),A.reset()}return{buffers:{color:s,depth:r,stencil:A},enable:J,disable:ge,bindFramebuffer:ye,drawBuffers:Be,useProgram:Ve,setBlending:ie,setMaterial:Z,setFlipSided:X,setCullFace:Y,setLineWidth:de,setPolygonOffset:ne,setScissorTest:fe,activeTexture:Oe,bindTexture:Le,unbindTexture:w,compressedTexImage2D:y,compressedTexImage3D:L,texImage2D:we,texImage3D:ae,updateUBOMapping:Te,uniformBlockBinding:me,texStorage2D:he,texStorage3D:ve,texSubImage2D:q,texSubImage3D:te,compressedTexSubImage2D:W,compressedTexSubImage3D:De,scissor:Ie,viewport:Pe,reset:qe}}function Wm(n,e,t,i,a,s,r){let A=e.has("WEBGL_multisampled_render_to_texture")?e.get("WEBGL_multisampled_render_to_texture"):null,o=typeof navigator>"u"?!1:/OculusBrowser/g.test(navigator.userAgent),c=new Ae,h=new WeakMap,l,m=new WeakMap,f=!1;try{f=typeof OffscreenCanvas<"u"&&new OffscreenCanvas(1,1).getContext("2d")!==null}catch{}function u(w,y){return f?new OffscreenCanvas(w,y):la("canvas")}function p(w,y,L){let q=1,te=Le(w);if((te.width>L||te.height>L)&&(q=L/Math.max(te.width,te.height)),q<1)if(typeof HTMLImageElement<"u"&&w instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&w instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&w instanceof ImageBitmap||typeof VideoFrame<"u"&&w instanceof VideoFrame){let W=Math.floor(q*te.width),De=Math.floor(q*te.height);l===void 0&&(l=u(W,De));let he=y?u(W,De):l;return he.width=W,he.height=De,he.getContext("2d").drawImage(w,0,0,W,De),console.warn("THREE.WebGLRenderer: Texture has been resized from ("+te.width+"x"+te.height+") to ("+W+"x"+De+")."),he}else return"data"in w&&console.warn("THREE.WebGLRenderer: Image in DataTexture is too big ("+te.width+"x"+te.height+")."),w;return w}function g(w){return w.generateMipmaps}function d(w){n.generateMipmap(w)}function b(w){return w.isWebGLCubeRenderTarget?n.TEXTURE_CUBE_MAP:w.isWebGL3DRenderTarget?n.TEXTURE_3D:w.isWebGLArrayRenderTarget||w.isCompressedArrayTexture?n.TEXTURE_2D_ARRAY:n.TEXTURE_2D}function E(w,y,L,q,te=!1){if(w!==null){if(n[w]!==void 0)return n[w];console.warn("THREE.WebGLRenderer: Attempt to use non-existing WebGL internal format '"+w+"'")}let W=y;if(y===n.RED&&(L===n.FLOAT&&(W=n.R32F),L===n.HALF_FLOAT&&(W=n.R16F),L===n.UNSIGNED_BYTE&&(W=n.R8)),y===n.RED_INTEGER&&(L===n.UNSIGNED_BYTE&&(W=n.R8UI),L===n.UNSIGNED_SHORT&&(W=n.R16UI),L===n.UNSIGNED_INT&&(W=n.R32UI),L===n.BYTE&&(W=n.R8I),L===n.SHORT&&(W=n.R16I),L===n.INT&&(W=n.R32I)),y===n.RG&&(L===n.FLOAT&&(W=n.RG32F),L===n.HALF_FLOAT&&(W=n.RG16F),L===n.UNSIGNED_BYTE&&(W=n.RG8)),y===n.RG_INTEGER&&(L===n.UNSIGNED_BYTE&&(W=n.RG8UI),L===n.UNSIGNED_SHORT&&(W=n.RG16UI),L===n.UNSIGNED_INT&&(W=n.RG32UI),L===n.BYTE&&(W=n.RG8I),L===n.SHORT&&(W=n.RG16I),L===n.INT&&(W=n.RG32I)),y===n.RGB_INTEGER&&(L===n.UNSIGNED_BYTE&&(W=n.RGB8UI),L===n.UNSIGNED_SHORT&&(W=n.RGB16UI),L===n.UNSIGNED_INT&&(W=n.RGB32UI),L===n.BYTE&&(W=n.RGB8I),L===n.SHORT&&(W=n.RGB16I),L===n.INT&&(W=n.RGB32I)),y===n.RGBA_INTEGER&&(L===n.UNSIGNED_BYTE&&(W=n.RGBA8UI),L===n.UNSIGNED_SHORT&&(W=n.RGBA16UI),L===n.UNSIGNED_INT&&(W=n.RGBA32UI),L===n.BYTE&&(W=n.RGBA8I),L===n.SHORT&&(W=n.RGBA16I),L===n.INT&&(W=n.RGBA32I)),y===n.RGB&&(L===n.UNSIGNED_INT_5_9_9_9_REV&&(W=n.RGB9_E5),L===n.UNSIGNED_INT_10F_11F_11F_REV&&(W=n.R11F_G11F_B10F)),y===n.RGBA){let De=te?ca:Xe.getTransfer(q);L===n.FLOAT&&(W=n.RGBA32F),L===n.HALF_FLOAT&&(W=n.RGBA16F),L===n.UNSIGNED_BYTE&&(W=De===tt?n.SRGB8_ALPHA8:n.RGBA8),L===n.UNSIGNED_SHORT_4_4_4_4&&(W=n.RGBA4),L===n.UNSIGNED_SHORT_5_5_5_1&&(W=n.RGB5_A1)}return(W===n.R16F||W===n.R32F||W===n.RG16F||W===n.RG32F||W===n.RGBA16F||W===n.RGBA32F)&&e.get("EXT_color_buffer_float"),W}function I(w,y){let L;return w?y===null||y===ki||y===On?L=n.DEPTH24_STENCIL8:y===ti?L=n.DEPTH32F_STENCIL8:y===kn&&(L=n.DEPTH24_STENCIL8,console.warn("DepthTexture: 16 bit depth attachment is not supported with stencil. Using 24-bit attachment.")):y===null||y===ki||y===On?L=n.DEPTH_COMPONENT24:y===ti?L=n.DEPTH_COMPONENT32F:y===kn&&(L=n.DEPTH_COMPONENT16),L}function C(w,y){return g(w)===!0||w.isFramebufferTexture&&w.minFilter!==Dt&&w.minFilter!==Zt?Math.log2(Math.max(y.width,y.height))+1:w.mipmaps!==void 0&&w.mipmaps.length>0?w.mipmaps.length:w.isCompressedTexture&&Array.isArray(w.image)?y.mipmaps.length:1}function x(w){let y=w.target;y.removeEventListener("dispose",x),_(y),y.isVideoTexture&&h.delete(y)}function v(w){let y=w.target;y.removeEventListener("dispose",v),B(y)}function _(w){let y=i.get(w);if(y.__webglInit===void 0)return;let L=w.source,q=m.get(L);if(q){let te=q[y.__cacheKey];te.usedTimes--,te.usedTimes===0&&M(w),Object.keys(q).length===0&&m.delete(L)}i.remove(w)}function M(w){let y=i.get(w);n.deleteTexture(y.__webglTexture);let L=w.source,q=m.get(L);delete q[y.__cacheKey],r.memory.textures--}function B(w){let y=i.get(w);if(w.depthTexture&&(w.depthTexture.dispose(),i.remove(w.depthTexture)),w.isWebGLCubeRenderTarget)for(let q=0;q<6;q++){if(Array.isArray(y.__webglFramebuffer[q]))for(let te=0;te<y.__webglFramebuffer[q].length;te++)n.deleteFramebuffer(y.__webglFramebuffer[q][te]);else n.deleteFramebuffer(y.__webglFramebuffer[q]);y.__webglDepthbuffer&&n.deleteRenderbuffer(y.__webglDepthbuffer[q])}else{if(Array.isArray(y.__webglFramebuffer))for(let q=0;q<y.__webglFramebuffer.length;q++)n.deleteFramebuffer(y.__webglFramebuffer[q]);else n.deleteFramebuffer(y.__webglFramebuffer);if(y.__webglDepthbuffer&&n.deleteRenderbuffer(y.__webglDepthbuffer),y.__webglMultisampledFramebuffer&&n.deleteFramebuffer(y.__webglMultisampledFramebuffer),y.__webglColorRenderbuffer)for(let q=0;q<y.__webglColorRenderbuffer.length;q++)y.__webglColorRenderbuffer[q]&&n.deleteRenderbuffer(y.__webglColorRenderbuffer[q]);y.__webglDepthRenderbuffer&&n.deleteRenderbuffer(y.__webglDepthRenderbuffer)}let L=w.textures;for(let q=0,te=L.length;q<te;q++){let W=i.get(L[q]);W.__webglTexture&&(n.deleteTexture(W.__webglTexture),r.memory.textures--),i.remove(L[q])}i.remove(w)}let D=0;function R(){D=0}function P(){let w=D;return w>=a.maxTextures&&console.warn("THREE.WebGLTextures: Trying to use "+w+" texture units while this GPU supports only "+a.maxTextures),D+=1,w}function G(w){let y=[];return y.push(w.wrapS),y.push(w.wrapT),y.push(w.wrapR||0),y.push(w.magFilter),y.push(w.minFilter),y.push(w.anisotropy),y.push(w.internalFormat),y.push(w.format),y.push(w.type),y.push(w.generateMipmaps),y.push(w.premultiplyAlpha),y.push(w.flipY),y.push(w.unpackAlignment),y.push(w.colorSpace),y.join()}function O(w,y){let L=i.get(w);if(w.isVideoTexture&&fe(w),w.isRenderTargetTexture===!1&&w.isExternalTexture!==!0&&w.version>0&&L.__version!==w.version){let q=w.image;if(q===null)console.warn("THREE.WebGLRenderer: Texture marked for update but no image data found.");else if(q.complete===!1)console.warn("THREE.WebGLRenderer: Texture marked for update but image is incomplete");else{j(L,w,y);return}}else w.isExternalTexture&&(L.__webglTexture=w.sourceTexture?w.sourceTexture:null);t.bindTexture(n.TEXTURE_2D,L.__webglTexture,n.TEXTURE0+y)}function k(w,y){let L=i.get(w);if(w.isRenderTargetTexture===!1&&w.version>0&&L.__version!==w.version){j(L,w,y);return}t.bindTexture(n.TEXTURE_2D_ARRAY,L.__webglTexture,n.TEXTURE0+y)}function K(w,y){let L=i.get(w);if(w.isRenderTargetTexture===!1&&w.version>0&&L.__version!==w.version){j(L,w,y);return}t.bindTexture(n.TEXTURE_3D,L.__webglTexture,n.TEXTURE0+y)}function H(w,y){let L=i.get(w);if(w.version>0&&L.__version!==w.version){J(L,w,y);return}t.bindTexture(n.TEXTURE_CUBE_MAP,L.__webglTexture,n.TEXTURE0+y)}let ee={[Ss]:n.REPEAT,[Ri]:n.CLAMP_TO_EDGE,[vs]:n.MIRRORED_REPEAT},oe={[Dt]:n.NEAREST,[Ph]:n.NEAREST_MIPMAP_NEAREST,[ka]:n.NEAREST_MIPMAP_LINEAR,[Zt]:n.LINEAR,[br]:n.LINEAR_MIPMAP_NEAREST,[Pi]:n.LINEAR_MIPMAP_LINEAR},le={[Gh]:n.NEVER,[Wh]:n.ALWAYS,[Hh]:n.LESS,[Lo]:n.LEQUAL,[zh]:n.EQUAL,[jh]:n.GEQUAL,[Vh]:n.GREATER,[qh]:n.NOTEQUAL};function Ee(w,y){if(y.type===ti&&e.has("OES_texture_float_linear")===!1&&(y.magFilter===Zt||y.magFilter===br||y.magFilter===ka||y.magFilter===Pi||y.minFilter===Zt||y.minFilter===br||y.minFilter===ka||y.minFilter===Pi)&&console.warn("THREE.WebGLRenderer: Unable to use linear filtering with floating point textures. OES_texture_float_linear not supported on this device."),n.texParameteri(w,n.TEXTURE_WRAP_S,ee[y.wrapS]),n.texParameteri(w,n.TEXTURE_WRAP_T,ee[y.wrapT]),(w===n.TEXTURE_3D||w===n.TEXTURE_2D_ARRAY)&&n.texParameteri(w,n.TEXTURE_WRAP_R,ee[y.wrapR]),n.texParameteri(w,n.TEXTURE_MAG_FILTER,oe[y.magFilter]),n.texParameteri(w,n.TEXTURE_MIN_FILTER,oe[y.minFilter]),y.compareFunction&&(n.texParameteri(w,n.TEXTURE_COMPARE_MODE,n.COMPARE_REF_TO_TEXTURE),n.texParameteri(w,n.TEXTURE_COMPARE_FUNC,le[y.compareFunction])),e.has("EXT_texture_filter_anisotropic")===!0){if(y.magFilter===Dt||y.minFilter!==ka&&y.minFilter!==Pi||y.type===ti&&e.has("OES_texture_float_linear")===!1)return;if(y.anisotropy>1||i.get(y).__currentAnisotropy){let L=e.get("EXT_texture_filter_anisotropic");n.texParameterf(w,L.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(y.anisotropy,a.getMaxAnisotropy())),i.get(y).__currentAnisotropy=y.anisotropy}}}function Ue(w,y){let L=!1;w.__webglInit===void 0&&(w.__webglInit=!0,y.addEventListener("dispose",x));let q=y.source,te=m.get(q);te===void 0&&(te={},m.set(q,te));let W=G(y);if(W!==w.__cacheKey){te[W]===void 0&&(te[W]={texture:n.createTexture(),usedTimes:0},r.memory.textures++,L=!0),te[W].usedTimes++;let De=te[w.__cacheKey];De!==void 0&&(te[w.__cacheKey].usedTimes--,De.usedTimes===0&&M(y)),w.__cacheKey=W,w.__webglTexture=te[W].texture}return L}function Qe(w,y,L){return Math.floor(Math.floor(w/L)/y)}function Ce(w,y,L,q){let W=w.updateRanges;if(W.length===0)t.texSubImage2D(n.TEXTURE_2D,0,0,0,y.width,y.height,L,q,y.data);else{W.sort((ae,Ie)=>ae.start-Ie.start);let De=0;for(let ae=1;ae<W.length;ae++){let Ie=W[De],Pe=W[ae],Te=Ie.start+Ie.count,me=Qe(Pe.start,y.width,4),qe=Qe(Ie.start,y.width,4);Pe.start<=Te+1&&me===qe&&Qe(Pe.start+Pe.count-1,y.width,4)===me?Ie.count=Math.max(Ie.count,Pe.start+Pe.count-Ie.start):(++De,W[De]=Pe)}W.length=De+1;let he=n.getParameter(n.UNPACK_ROW_LENGTH),ve=n.getParameter(n.UNPACK_SKIP_PIXELS),we=n.getParameter(n.UNPACK_SKIP_ROWS);n.pixelStorei(n.UNPACK_ROW_LENGTH,y.width);for(let ae=0,Ie=W.length;ae<Ie;ae++){let Pe=W[ae],Te=Math.floor(Pe.start/4),me=Math.ceil(Pe.count/4),qe=Te%y.width,F=Math.floor(Te/y.width),ce=me,ue=1;n.pixelStorei(n.UNPACK_SKIP_PIXELS,qe),n.pixelStorei(n.UNPACK_SKIP_ROWS,F),t.texSubImage2D(n.TEXTURE_2D,0,qe,F,ce,ue,L,q,y.data)}w.clearUpdateRanges(),n.pixelStorei(n.UNPACK_ROW_LENGTH,he),n.pixelStorei(n.UNPACK_SKIP_PIXELS,ve),n.pixelStorei(n.UNPACK_SKIP_ROWS,we)}}function j(w,y,L){let q=n.TEXTURE_2D;(y.isDataArrayTexture||y.isCompressedArrayTexture)&&(q=n.TEXTURE_2D_ARRAY),y.isData3DTexture&&(q=n.TEXTURE_3D);let te=Ue(w,y),W=y.source;t.bindTexture(q,w.__webglTexture,n.TEXTURE0+L);let De=i.get(W);if(W.version!==De.__version||te===!0){t.activeTexture(n.TEXTURE0+L);let he=Xe.getPrimaries(Xe.workingColorSpace),ve=y.colorSpace===Si?null:Xe.getPrimaries(y.colorSpace),we=y.colorSpace===Si||he===ve?n.NONE:n.BROWSER_DEFAULT_WEBGL;n.pixelStorei(n.UNPACK_FLIP_Y_WEBGL,y.flipY),n.pixelStorei(n.UNPACK_PREMULTIPLY_ALPHA_WEBGL,y.premultiplyAlpha),n.pixelStorei(n.UNPACK_ALIGNMENT,y.unpackAlignment),n.pixelStorei(n.UNPACK_COLORSPACE_CONVERSION_WEBGL,we);let ae=p(y.image,!1,a.maxTextureSize);ae=Oe(y,ae);let Ie=s.convert(y.format,y.colorSpace),Pe=s.convert(y.type),Te=E(y.internalFormat,Ie,Pe,y.colorSpace,y.isVideoTexture);Ee(q,y);let me,qe=y.mipmaps,F=y.isVideoTexture!==!0,ce=De.__version===void 0||te===!0,ue=W.dataReady,Me=C(y,ae);if(y.isDepthTexture)Te=I(y.format===Gn,y.type),ce&&(F?t.texStorage2D(n.TEXTURE_2D,1,Te,ae.width,ae.height):t.texImage2D(n.TEXTURE_2D,0,Te,ae.width,ae.height,0,Ie,Pe,null));else if(y.isDataTexture)if(qe.length>0){F&&ce&&t.texStorage2D(n.TEXTURE_2D,Me,Te,qe[0].width,qe[0].height);for(let se=0,$=qe.length;se<$;se++)me=qe[se],F?ue&&t.texSubImage2D(n.TEXTURE_2D,se,0,0,me.width,me.height,Ie,Pe,me.data):t.texImage2D(n.TEXTURE_2D,se,Te,me.width,me.height,0,Ie,Pe,me.data);y.generateMipmaps=!1}else F?(ce&&t.texStorage2D(n.TEXTURE_2D,Me,Te,ae.width,ae.height),ue&&Ce(y,ae,Ie,Pe)):t.texImage2D(n.TEXTURE_2D,0,Te,ae.width,ae.height,0,Ie,Pe,ae.data);else if(y.isCompressedTexture)if(y.isCompressedArrayTexture){F&&ce&&t.texStorage3D(n.TEXTURE_2D_ARRAY,Me,Te,qe[0].width,qe[0].height,ae.depth);for(let se=0,$=qe.length;se<$;se++)if(me=qe[se],y.format!==qt)if(Ie!==null)if(F){if(ue)if(y.layerUpdates.size>0){let _e=Wo(me.width,me.height,y.format,y.type);for(let Ge of y.layerUpdates){let st=me.data.subarray(Ge*_e/me.data.BYTES_PER_ELEMENT,(Ge+1)*_e/me.data.BYTES_PER_ELEMENT);t.compressedTexSubImage3D(n.TEXTURE_2D_ARRAY,se,0,0,Ge,me.width,me.height,1,Ie,st)}y.clearLayerUpdates()}else t.compressedTexSubImage3D(n.TEXTURE_2D_ARRAY,se,0,0,0,me.width,me.height,ae.depth,Ie,me.data)}else t.compressedTexImage3D(n.TEXTURE_2D_ARRAY,se,Te,me.width,me.height,ae.depth,0,me.data,0,0);else console.warn("THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()");else F?ue&&t.texSubImage3D(n.TEXTURE_2D_ARRAY,se,0,0,0,me.width,me.height,ae.depth,Ie,Pe,me.data):t.texImage3D(n.TEXTURE_2D_ARRAY,se,Te,me.width,me.height,ae.depth,0,Ie,Pe,me.data)}else{F&&ce&&t.texStorage2D(n.TEXTURE_2D,Me,Te,qe[0].width,qe[0].height);for(let se=0,$=qe.length;se<$;se++)me=qe[se],y.format!==qt?Ie!==null?F?ue&&t.compressedTexSubImage2D(n.TEXTURE_2D,se,0,0,me.width,me.height,Ie,me.data):t.compressedTexImage2D(n.TEXTURE_2D,se,Te,me.width,me.height,0,me.data):console.warn("THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()"):F?ue&&t.texSubImage2D(n.TEXTURE_2D,se,0,0,me.width,me.height,Ie,Pe,me.data):t.texImage2D(n.TEXTURE_2D,se,Te,me.width,me.height,0,Ie,Pe,me.data)}else if(y.isDataArrayTexture)if(F){if(ce&&t.texStorage3D(n.TEXTURE_2D_ARRAY,Me,Te,ae.width,ae.height,ae.depth),ue)if(y.layerUpdates.size>0){let se=Wo(ae.width,ae.height,y.format,y.type);for(let $ of y.layerUpdates){let _e=ae.data.subarray($*se/ae.data.BYTES_PER_ELEMENT,($+1)*se/ae.data.BYTES_PER_ELEMENT);t.texSubImage3D(n.TEXTURE_2D_ARRAY,0,0,0,$,ae.width,ae.height,1,Ie,Pe,_e)}y.clearLayerUpdates()}else t.texSubImage3D(n.TEXTURE_2D_ARRAY,0,0,0,0,ae.width,ae.height,ae.depth,Ie,Pe,ae.data)}else t.texImage3D(n.TEXTURE_2D_ARRAY,0,Te,ae.width,ae.height,ae.depth,0,Ie,Pe,ae.data);else if(y.isData3DTexture)F?(ce&&t.texStorage3D(n.TEXTURE_3D,Me,Te,ae.width,ae.height,ae.depth),ue&&t.texSubImage3D(n.TEXTURE_3D,0,0,0,0,ae.width,ae.height,ae.depth,Ie,Pe,ae.data)):t.texImage3D(n.TEXTURE_3D,0,Te,ae.width,ae.height,ae.depth,0,Ie,Pe,ae.data);else if(y.isFramebufferTexture){if(ce)if(F)t.texStorage2D(n.TEXTURE_2D,Me,Te,ae.width,ae.height);else{let se=ae.width,$=ae.height;for(let _e=0;_e<Me;_e++)t.texImage2D(n.TEXTURE_2D,_e,Te,se,$,0,Ie,Pe,null),se>>=1,$>>=1}}else if(qe.length>0){if(F&&ce){let se=Le(qe[0]);t.texStorage2D(n.TEXTURE_2D,Me,Te,se.width,se.height)}for(let se=0,$=qe.length;se<$;se++)me=qe[se],F?ue&&t.texSubImage2D(n.TEXTURE_2D,se,0,0,Ie,Pe,me):t.texImage2D(n.TEXTURE_2D,se,Te,Ie,Pe,me);y.generateMipmaps=!1}else if(F){if(ce){let se=Le(ae);t.texStorage2D(n.TEXTURE_2D,Me,Te,se.width,se.height)}ue&&t.texSubImage2D(n.TEXTURE_2D,0,0,0,Ie,Pe,ae)}else t.texImage2D(n.TEXTURE_2D,0,Te,Ie,Pe,ae);g(y)&&d(q),De.__version=W.version,y.onUpdate&&y.onUpdate(y)}w.__version=y.version}function J(w,y,L){if(y.image.length!==6)return;let q=Ue(w,y),te=y.source;t.bindTexture(n.TEXTURE_CUBE_MAP,w.__webglTexture,n.TEXTURE0+L);let W=i.get(te);if(te.version!==W.__version||q===!0){t.activeTexture(n.TEXTURE0+L);let De=Xe.getPrimaries(Xe.workingColorSpace),he=y.colorSpace===Si?null:Xe.getPrimaries(y.colorSpace),ve=y.colorSpace===Si||De===he?n.NONE:n.BROWSER_DEFAULT_WEBGL;n.pixelStorei(n.UNPACK_FLIP_Y_WEBGL,y.flipY),n.pixelStorei(n.UNPACK_PREMULTIPLY_ALPHA_WEBGL,y.premultiplyAlpha),n.pixelStorei(n.UNPACK_ALIGNMENT,y.unpackAlignment),n.pixelStorei(n.UNPACK_COLORSPACE_CONVERSION_WEBGL,ve);let we=y.isCompressedTexture||y.image[0].isCompressedTexture,ae=y.image[0]&&y.image[0].isDataTexture,Ie=[];for(let $=0;$<6;$++)!we&&!ae?Ie[$]=p(y.image[$],!0,a.maxCubemapSize):Ie[$]=ae?y.image[$].image:y.image[$],Ie[$]=Oe(y,Ie[$]);let Pe=Ie[0],Te=s.convert(y.format,y.colorSpace),me=s.convert(y.type),qe=E(y.internalFormat,Te,me,y.colorSpace),F=y.isVideoTexture!==!0,ce=W.__version===void 0||q===!0,ue=te.dataReady,Me=C(y,Pe);Ee(n.TEXTURE_CUBE_MAP,y);let se;if(we){F&&ce&&t.texStorage2D(n.TEXTURE_CUBE_MAP,Me,qe,Pe.width,Pe.height);for(let $=0;$<6;$++){se=Ie[$].mipmaps;for(let _e=0;_e<se.length;_e++){let Ge=se[_e];y.format!==qt?Te!==null?F?ue&&t.compressedTexSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+$,_e,0,0,Ge.width,Ge.height,Te,Ge.data):t.compressedTexImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+$,_e,qe,Ge.width,Ge.height,0,Ge.data):console.warn("THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .setTextureCube()"):F?ue&&t.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+$,_e,0,0,Ge.width,Ge.height,Te,me,Ge.data):t.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+$,_e,qe,Ge.width,Ge.height,0,Te,me,Ge.data)}}}else{if(se=y.mipmaps,F&&ce){se.length>0&&Me++;let $=Le(Ie[0]);t.texStorage2D(n.TEXTURE_CUBE_MAP,Me,qe,$.width,$.height)}for(let $=0;$<6;$++)if(ae){F?ue&&t.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+$,0,0,0,Ie[$].width,Ie[$].height,Te,me,Ie[$].data):t.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+$,0,qe,Ie[$].width,Ie[$].height,0,Te,me,Ie[$].data);for(let _e=0;_e<se.length;_e++){let st=se[_e].image[$].image;F?ue&&t.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+$,_e+1,0,0,st.width,st.height,Te,me,st.data):t.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+$,_e+1,qe,st.width,st.height,0,Te,me,st.data)}}else{F?ue&&t.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+$,0,0,0,Te,me,Ie[$]):t.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+$,0,qe,Te,me,Ie[$]);for(let _e=0;_e<se.length;_e++){let Ge=se[_e];F?ue&&t.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+$,_e+1,0,0,Te,me,Ge.image[$]):t.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+$,_e+1,qe,Te,me,Ge.image[$])}}}g(y)&&d(n.TEXTURE_CUBE_MAP),W.__version=te.version,y.onUpdate&&y.onUpdate(y)}w.__version=y.version}function ge(w,y,L,q,te,W){let De=s.convert(L.format,L.colorSpace),he=s.convert(L.type),ve=E(L.internalFormat,De,he,L.colorSpace),we=i.get(y),ae=i.get(L);if(ae.__renderTarget=y,!we.__hasExternalTextures){let Ie=Math.max(1,y.width>>W),Pe=Math.max(1,y.height>>W);te===n.TEXTURE_3D||te===n.TEXTURE_2D_ARRAY?t.texImage3D(te,W,ve,Ie,Pe,y.depth,0,De,he,null):t.texImage2D(te,W,ve,Ie,Pe,0,De,he,null)}t.bindFramebuffer(n.FRAMEBUFFER,w),ne(y)?A.framebufferTexture2DMultisampleEXT(n.FRAMEBUFFER,q,te,ae.__webglTexture,0,de(y)):(te===n.TEXTURE_2D||te>=n.TEXTURE_CUBE_MAP_POSITIVE_X&&te<=n.TEXTURE_CUBE_MAP_NEGATIVE_Z)&&n.framebufferTexture2D(n.FRAMEBUFFER,q,te,ae.__webglTexture,W),t.bindFramebuffer(n.FRAMEBUFFER,null)}function ye(w,y,L){if(n.bindRenderbuffer(n.RENDERBUFFER,w),y.depthBuffer){let q=y.depthTexture,te=q&&q.isDepthTexture?q.type:null,W=I(y.stencilBuffer,te),De=y.stencilBuffer?n.DEPTH_STENCIL_ATTACHMENT:n.DEPTH_ATTACHMENT,he=de(y);ne(y)?A.renderbufferStorageMultisampleEXT(n.RENDERBUFFER,he,W,y.width,y.height):L?n.renderbufferStorageMultisample(n.RENDERBUFFER,he,W,y.width,y.height):n.renderbufferStorage(n.RENDERBUFFER,W,y.width,y.height),n.framebufferRenderbuffer(n.FRAMEBUFFER,De,n.RENDERBUFFER,w)}else{let q=y.textures;for(let te=0;te<q.length;te++){let W=q[te],De=s.convert(W.format,W.colorSpace),he=s.convert(W.type),ve=E(W.internalFormat,De,he,W.colorSpace),we=de(y);L&&ne(y)===!1?n.renderbufferStorageMultisample(n.RENDERBUFFER,we,ve,y.width,y.height):ne(y)?A.renderbufferStorageMultisampleEXT(n.RENDERBUFFER,we,ve,y.width,y.height):n.renderbufferStorage(n.RENDERBUFFER,ve,y.width,y.height)}}n.bindRenderbuffer(n.RENDERBUFFER,null)}function Be(w,y){if(y&&y.isWebGLCubeRenderTarget)throw new Error("Depth Texture with cube render targets is not supported");if(t.bindFramebuffer(n.FRAMEBUFFER,w),!(y.depthTexture&&y.depthTexture.isDepthTexture))throw new Error("renderTarget.depthTexture must be an instance of THREE.DepthTexture");let q=i.get(y.depthTexture);q.__renderTarget=y,(!q.__webglTexture||y.depthTexture.image.width!==y.width||y.depthTexture.image.height!==y.height)&&(y.depthTexture.image.width=y.width,y.depthTexture.image.height=y.height,y.depthTexture.needsUpdate=!0),O(y.depthTexture,0);let te=q.__webglTexture,W=de(y);if(y.depthTexture.format===wn)ne(y)?A.framebufferTexture2DMultisampleEXT(n.FRAMEBUFFER,n.DEPTH_ATTACHMENT,n.TEXTURE_2D,te,0,W):n.framebufferTexture2D(n.FRAMEBUFFER,n.DEPTH_ATTACHMENT,n.TEXTURE_2D,te,0);else if(y.depthTexture.format===Gn)ne(y)?A.framebufferTexture2DMultisampleEXT(n.FRAMEBUFFER,n.DEPTH_STENCIL_ATTACHMENT,n.TEXTURE_2D,te,0,W):n.framebufferTexture2D(n.FRAMEBUFFER,n.DEPTH_STENCIL_ATTACHMENT,n.TEXTURE_2D,te,0);else throw new Error("Unknown depthTexture format")}function Ve(w){let y=i.get(w),L=w.isWebGLCubeRenderTarget===!0;if(y.__boundDepthTexture!==w.depthTexture){let q=w.depthTexture;if(y.__depthDisposeCallback&&y.__depthDisposeCallback(),q){let te=()=>{delete y.__boundDepthTexture,delete y.__depthDisposeCallback,q.removeEventListener("dispose",te)};q.addEventListener("dispose",te),y.__depthDisposeCallback=te}y.__boundDepthTexture=q}if(w.depthTexture&&!y.__autoAllocateDepthBuffer){if(L)throw new Error("target.depthTexture not supported in Cube render targets");let q=w.texture.mipmaps;q&&q.length>0?Be(y.__webglFramebuffer[0],w):Be(y.__webglFramebuffer,w)}else if(L){y.__webglDepthbuffer=[];for(let q=0;q<6;q++)if(t.bindFramebuffer(n.FRAMEBUFFER,y.__webglFramebuffer[q]),y.__webglDepthbuffer[q]===void 0)y.__webglDepthbuffer[q]=n.createRenderbuffer(),ye(y.__webglDepthbuffer[q],w,!1);else{let te=w.stencilBuffer?n.DEPTH_STENCIL_ATTACHMENT:n.DEPTH_ATTACHMENT,W=y.__webglDepthbuffer[q];n.bindRenderbuffer(n.RENDERBUFFER,W),n.framebufferRenderbuffer(n.FRAMEBUFFER,te,n.RENDERBUFFER,W)}}else{let q=w.texture.mipmaps;if(q&&q.length>0?t.bindFramebuffer(n.FRAMEBUFFER,y.__webglFramebuffer[0]):t.bindFramebuffer(n.FRAMEBUFFER,y.__webglFramebuffer),y.__webglDepthbuffer===void 0)y.__webglDepthbuffer=n.createRenderbuffer(),ye(y.__webglDepthbuffer,w,!1);else{let te=w.stencilBuffer?n.DEPTH_STENCIL_ATTACHMENT:n.DEPTH_ATTACHMENT,W=y.__webglDepthbuffer;n.bindRenderbuffer(n.RENDERBUFFER,W),n.framebufferRenderbuffer(n.FRAMEBUFFER,te,n.RENDERBUFFER,W)}}t.bindFramebuffer(n.FRAMEBUFFER,null)}function at(w,y,L){let q=i.get(w);y!==void 0&&ge(q.__webglFramebuffer,w,w.texture,n.COLOR_ATTACHMENT0,n.TEXTURE_2D,0),L!==void 0&&Ve(w)}function Q(w){let y=w.texture,L=i.get(w),q=i.get(y);w.addEventListener("dispose",v);let te=w.textures,W=w.isWebGLCubeRenderTarget===!0,De=te.length>1;if(De||(q.__webglTexture===void 0&&(q.__webglTexture=n.createTexture()),q.__version=y.version,r.memory.textures++),W){L.__webglFramebuffer=[];for(let he=0;he<6;he++)if(y.mipmaps&&y.mipmaps.length>0){L.__webglFramebuffer[he]=[];for(let ve=0;ve<y.mipmaps.length;ve++)L.__webglFramebuffer[he][ve]=n.createFramebuffer()}else L.__webglFramebuffer[he]=n.createFramebuffer()}else{if(y.mipmaps&&y.mipmaps.length>0){L.__webglFramebuffer=[];for(let he=0;he<y.mipmaps.length;he++)L.__webglFramebuffer[he]=n.createFramebuffer()}else L.__webglFramebuffer=n.createFramebuffer();if(De)for(let he=0,ve=te.length;he<ve;he++){let we=i.get(te[he]);we.__webglTexture===void 0&&(we.__webglTexture=n.createTexture(),r.memory.textures++)}if(w.samples>0&&ne(w)===!1){L.__webglMultisampledFramebuffer=n.createFramebuffer(),L.__webglColorRenderbuffer=[],t.bindFramebuffer(n.FRAMEBUFFER,L.__webglMultisampledFramebuffer);for(let he=0;he<te.length;he++){let ve=te[he];L.__webglColorRenderbuffer[he]=n.createRenderbuffer(),n.bindRenderbuffer(n.RENDERBUFFER,L.__webglColorRenderbuffer[he]);let we=s.convert(ve.format,ve.colorSpace),ae=s.convert(ve.type),Ie=E(ve.internalFormat,we,ae,ve.colorSpace,w.isXRRenderTarget===!0),Pe=de(w);n.renderbufferStorageMultisample(n.RENDERBUFFER,Pe,Ie,w.width,w.height),n.framebufferRenderbuffer(n.FRAMEBUFFER,n.COLOR_ATTACHMENT0+he,n.RENDERBUFFER,L.__webglColorRenderbuffer[he])}n.bindRenderbuffer(n.RENDERBUFFER,null),w.depthBuffer&&(L.__webglDepthRenderbuffer=n.createRenderbuffer(),ye(L.__webglDepthRenderbuffer,w,!0)),t.bindFramebuffer(n.FRAMEBUFFER,null)}}if(W){t.bindTexture(n.TEXTURE_CUBE_MAP,q.__webglTexture),Ee(n.TEXTURE_CUBE_MAP,y);for(let he=0;he<6;he++)if(y.mipmaps&&y.mipmaps.length>0)for(let ve=0;ve<y.mipmaps.length;ve++)ge(L.__webglFramebuffer[he][ve],w,y,n.COLOR_ATTACHMENT0,n.TEXTURE_CUBE_MAP_POSITIVE_X+he,ve);else ge(L.__webglFramebuffer[he],w,y,n.COLOR_ATTACHMENT0,n.TEXTURE_CUBE_MAP_POSITIVE_X+he,0);g(y)&&d(n.TEXTURE_CUBE_MAP),t.unbindTexture()}else if(De){for(let he=0,ve=te.length;he<ve;he++){let we=te[he],ae=i.get(we),Ie=n.TEXTURE_2D;(w.isWebGL3DRenderTarget||w.isWebGLArrayRenderTarget)&&(Ie=w.isWebGL3DRenderTarget?n.TEXTURE_3D:n.TEXTURE_2D_ARRAY),t.bindTexture(Ie,ae.__webglTexture),Ee(Ie,we),ge(L.__webglFramebuffer,w,we,n.COLOR_ATTACHMENT0+he,Ie,0),g(we)&&d(Ie)}t.unbindTexture()}else{let he=n.TEXTURE_2D;if((w.isWebGL3DRenderTarget||w.isWebGLArrayRenderTarget)&&(he=w.isWebGL3DRenderTarget?n.TEXTURE_3D:n.TEXTURE_2D_ARRAY),t.bindTexture(he,q.__webglTexture),Ee(he,y),y.mipmaps&&y.mipmaps.length>0)for(let ve=0;ve<y.mipmaps.length;ve++)ge(L.__webglFramebuffer[ve],w,y,n.COLOR_ATTACHMENT0,he,ve);else ge(L.__webglFramebuffer,w,y,n.COLOR_ATTACHMENT0,he,0);g(y)&&d(he),t.unbindTexture()}w.depthBuffer&&Ve(w)}function ie(w){let y=w.textures;for(let L=0,q=y.length;L<q;L++){let te=y[L];if(g(te)){let W=b(w),De=i.get(te).__webglTexture;t.bindTexture(W,De),d(W),t.unbindTexture()}}}let Z=[],X=[];function Y(w){if(w.samples>0){if(ne(w)===!1){let y=w.textures,L=w.width,q=w.height,te=n.COLOR_BUFFER_BIT,W=w.stencilBuffer?n.DEPTH_STENCIL_ATTACHMENT:n.DEPTH_ATTACHMENT,De=i.get(w),he=y.length>1;if(he)for(let we=0;we<y.length;we++)t.bindFramebuffer(n.FRAMEBUFFER,De.__webglMultisampledFramebuffer),n.framebufferRenderbuffer(n.FRAMEBUFFER,n.COLOR_ATTACHMENT0+we,n.RENDERBUFFER,null),t.bindFramebuffer(n.FRAMEBUFFER,De.__webglFramebuffer),n.framebufferTexture2D(n.DRAW_FRAMEBUFFER,n.COLOR_ATTACHMENT0+we,n.TEXTURE_2D,null,0);t.bindFramebuffer(n.READ_FRAMEBUFFER,De.__webglMultisampledFramebuffer);let ve=w.texture.mipmaps;ve&&ve.length>0?t.bindFramebuffer(n.DRAW_FRAMEBUFFER,De.__webglFramebuffer[0]):t.bindFramebuffer(n.DRAW_FRAMEBUFFER,De.__webglFramebuffer);for(let we=0;we<y.length;we++){if(w.resolveDepthBuffer&&(w.depthBuffer&&(te|=n.DEPTH_BUFFER_BIT),w.stencilBuffer&&w.resolveStencilBuffer&&(te|=n.STENCIL_BUFFER_BIT)),he){n.framebufferRenderbuffer(n.READ_FRAMEBUFFER,n.COLOR_ATTACHMENT0,n.RENDERBUFFER,De.__webglColorRenderbuffer[we]);let ae=i.get(y[we]).__webglTexture;n.framebufferTexture2D(n.DRAW_FRAMEBUFFER,n.COLOR_ATTACHMENT0,n.TEXTURE_2D,ae,0)}n.blitFramebuffer(0,0,L,q,0,0,L,q,te,n.NEAREST),o===!0&&(Z.length=0,X.length=0,Z.push(n.COLOR_ATTACHMENT0+we),w.depthBuffer&&w.resolveDepthBuffer===!1&&(Z.push(W),X.push(W),n.invalidateFramebuffer(n.DRAW_FRAMEBUFFER,X)),n.invalidateFramebuffer(n.READ_FRAMEBUFFER,Z))}if(t.bindFramebuffer(n.READ_FRAMEBUFFER,null),t.bindFramebuffer(n.DRAW_FRAMEBUFFER,null),he)for(let we=0;we<y.length;we++){t.bindFramebuffer(n.FRAMEBUFFER,De.__webglMultisampledFramebuffer),n.framebufferRenderbuffer(n.FRAMEBUFFER,n.COLOR_ATTACHMENT0+we,n.RENDERBUFFER,De.__webglColorRenderbuffer[we]);let ae=i.get(y[we]).__webglTexture;t.bindFramebuffer(n.FRAMEBUFFER,De.__webglFramebuffer),n.framebufferTexture2D(n.DRAW_FRAMEBUFFER,n.COLOR_ATTACHMENT0+we,n.TEXTURE_2D,ae,0)}t.bindFramebuffer(n.DRAW_FRAMEBUFFER,De.__webglMultisampledFramebuffer)}else if(w.depthBuffer&&w.resolveDepthBuffer===!1&&o){let y=w.stencilBuffer?n.DEPTH_STENCIL_ATTACHMENT:n.DEPTH_ATTACHMENT;n.invalidateFramebuffer(n.DRAW_FRAMEBUFFER,[y])}}}function de(w){return Math.min(a.maxSamples,w.samples)}function ne(w){let y=i.get(w);return w.samples>0&&e.has("WEBGL_multisampled_render_to_texture")===!0&&y.__useRenderToTexture!==!1}function fe(w){let y=r.render.frame;h.get(w)!==y&&(h.set(w,y),w.update())}function Oe(w,y){let L=w.colorSpace,q=w.format,te=w.type;return w.isCompressedTexture===!0||w.isVideoTexture===!0||L!==Ji&&L!==Si&&(Xe.getTransfer(L)===tt?(q!==qt||te!==ei)&&console.warn("THREE.WebGLTextures: sRGB encoded textures have to use RGBAFormat and UnsignedByteType."):console.error("THREE.WebGLTextures: Unsupported texture color space:",L)),y}function Le(w){return typeof HTMLImageElement<"u"&&w instanceof HTMLImageElement?(c.width=w.naturalWidth||w.width,c.height=w.naturalHeight||w.height):typeof VideoFrame<"u"&&w instanceof VideoFrame?(c.width=w.displayWidth,c.height=w.displayHeight):(c.width=w.width,c.height=w.height),c}this.allocateTextureUnit=P,this.resetTextureUnits=R,this.setTexture2D=O,this.setTexture2DArray=k,this.setTexture3D=K,this.setTextureCube=H,this.rebindTextures=at,this.setupRenderTarget=Q,this.updateRenderTargetMipmap=ie,this.updateMultisampleRenderTarget=Y,this.setupDepthRenderbuffer=Ve,this.setupFrameBufferTexture=ge,this.useMultisampledRTT=ne}function Km(n,e){function t(i,a=Si){let s,r=Xe.getTransfer(a);if(i===ei)return n.UNSIGNED_BYTE;if(i===Er)return n.UNSIGNED_SHORT_4_4_4_4;if(i===Cr)return n.UNSIGNED_SHORT_5_5_5_1;if(i===Fo)return n.UNSIGNED_INT_5_9_9_9_REV;if(i===Uo)return n.UNSIGNED_INT_10F_11F_11F_REV;if(i===To)return n.BYTE;if(i===Ro)return n.SHORT;if(i===kn)return n.UNSIGNED_SHORT;if(i===Ir)return n.INT;if(i===ki)return n.UNSIGNED_INT;if(i===ti)return n.FLOAT;if(i===Ln)return n.HALF_FLOAT;if(i===No)return n.ALPHA;if(i===Po)return n.RGB;if(i===qt)return n.RGBA;if(i===wn)return n.DEPTH_COMPONENT;if(i===Gn)return n.DEPTH_STENCIL;if(i===yr)return n.RED;if(i===Br)return n.RED_INTEGER;if(i===ko)return n.RG;if(i===xr)return n.RG_INTEGER;if(i===Mr)return n.RGBA_INTEGER;if(i===La||i===Oa||i===Ga||i===Ha)if(r===tt)if(s=e.get("WEBGL_compressed_texture_s3tc_srgb"),s!==null){if(i===La)return s.COMPRESSED_SRGB_S3TC_DXT1_EXT;if(i===Oa)return s.COMPRESSED_SRGB_ALPHA_S3TC_DXT1_EXT;if(i===Ga)return s.COMPRESSED_SRGB_ALPHA_S3TC_DXT3_EXT;if(i===Ha)return s.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT}else return null;else if(s=e.get("WEBGL_compressed_texture_s3tc"),s!==null){if(i===La)return s.COMPRESSED_RGB_S3TC_DXT1_EXT;if(i===Oa)return s.COMPRESSED_RGBA_S3TC_DXT1_EXT;if(i===Ga)return s.COMPRESSED_RGBA_S3TC_DXT3_EXT;if(i===Ha)return s.COMPRESSED_RGBA_S3TC_DXT5_EXT}else return null;if(i===Sr||i===vr||i===wr||i===_r)if(s=e.get("WEBGL_compressed_texture_pvrtc"),s!==null){if(i===Sr)return s.COMPRESSED_RGB_PVRTC_4BPPV1_IMG;if(i===vr)return s.COMPRESSED_RGB_PVRTC_2BPPV1_IMG;if(i===wr)return s.COMPRESSED_RGBA_PVRTC_4BPPV1_IMG;if(i===_r)return s.COMPRESSED_RGBA_PVRTC_2BPPV1_IMG}else return null;if(i===Dr||i===Qr||i===Tr)if(s=e.get("WEBGL_compressed_texture_etc"),s!==null){if(i===Dr||i===Qr)return r===tt?s.COMPRESSED_SRGB8_ETC2:s.COMPRESSED_RGB8_ETC2;if(i===Tr)return r===tt?s.COMPRESSED_SRGB8_ALPHA8_ETC2_EAC:s.COMPRESSED_RGBA8_ETC2_EAC}else return null;if(i===Rr||i===Fr||i===Ur||i===Nr||i===Pr||i===kr||i===Lr||i===Or||i===Gr||i===Hr||i===zr||i===Vr||i===qr||i===jr)if(s=e.get("WEBGL_compressed_texture_astc"),s!==null){if(i===Rr)return r===tt?s.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR:s.COMPRESSED_RGBA_ASTC_4x4_KHR;if(i===Fr)return r===tt?s.COMPRESSED_SRGB8_ALPHA8_ASTC_5x4_KHR:s.COMPRESSED_RGBA_ASTC_5x4_KHR;if(i===Ur)return r===tt?s.COMPRESSED_SRGB8_ALPHA8_ASTC_5x5_KHR:s.COMPRESSED_RGBA_ASTC_5x5_KHR;if(i===Nr)return r===tt?s.COMPRESSED_SRGB8_ALPHA8_ASTC_6x5_KHR:s.COMPRESSED_RGBA_ASTC_6x5_KHR;if(i===Pr)return r===tt?s.COMPRESSED_SRGB8_ALPHA8_ASTC_6x6_KHR:s.COMPRESSED_RGBA_ASTC_6x6_KHR;if(i===kr)return r===tt?s.COMPRESSED_SRGB8_ALPHA8_ASTC_8x5_KHR:s.COMPRESSED_RGBA_ASTC_8x5_KHR;if(i===Lr)return r===tt?s.COMPRESSED_SRGB8_ALPHA8_ASTC_8x6_KHR:s.COMPRESSED_RGBA_ASTC_8x6_KHR;if(i===Or)return r===tt?s.COMPRESSED_SRGB8_ALPHA8_ASTC_8x8_KHR:s.COMPRESSED_RGBA_ASTC_8x8_KHR;if(i===Gr)return r===tt?s.COMPRESSED_SRGB8_ALPHA8_ASTC_10x5_KHR:s.COMPRESSED_RGBA_ASTC_10x5_KHR;if(i===Hr)return r===tt?s.COMPRESSED_SRGB8_ALPHA8_ASTC_10x6_KHR:s.COMPRESSED_RGBA_ASTC_10x6_KHR;if(i===zr)return r===tt?s.COMPRESSED_SRGB8_ALPHA8_ASTC_10x8_KHR:s.COMPRESSED_RGBA_ASTC_10x8_KHR;if(i===Vr)return r===tt?s.COMPRESSED_SRGB8_ALPHA8_ASTC_10x10_KHR:s.COMPRESSED_RGBA_ASTC_10x10_KHR;if(i===qr)return r===tt?s.COMPRESSED_SRGB8_ALPHA8_ASTC_12x10_KHR:s.COMPRESSED_RGBA_ASTC_12x10_KHR;if(i===jr)return r===tt?s.COMPRESSED_SRGB8_ALPHA8_ASTC_12x12_KHR:s.COMPRESSED_RGBA_ASTC_12x12_KHR}else return null;if(i===Wr||i===Kr||i===Jr)if(s=e.get("EXT_texture_compression_bptc"),s!==null){if(i===Wr)return r===tt?s.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT:s.COMPRESSED_RGBA_BPTC_UNORM_EXT;if(i===Kr)return s.COMPRESSED_RGB_BPTC_SIGNED_FLOAT_EXT;if(i===Jr)return s.COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT_EXT}else return null;if(i===Yr||i===Xr||i===Zr||i===$r)if(s=e.get("EXT_texture_compression_rgtc"),s!==null){if(i===Yr)return s.COMPRESSED_RED_RGTC1_EXT;if(i===Xr)return s.COMPRESSED_SIGNED_RED_RGTC1_EXT;if(i===Zr)return s.COMPRESSED_RED_GREEN_RGTC2_EXT;if(i===$r)return s.COMPRESSED_SIGNED_RED_GREEN_RGTC2_EXT}else return null;return i===On?n.UNSIGNED_INT_24_8:n[i]!==void 0?n[i]:null}return{convert:t}}var Jm=`
void main() {

	gl_Position = vec4( position, 1.0 );

}`,Ym=`
uniform sampler2DArray depthColor;
uniform float depthWidth;
uniform float depthHeight;

void main() {

	vec2 coord = vec2( gl_FragCoord.x / depthWidth, gl_FragCoord.y / depthHeight );

	if ( coord.x >= 1.0 ) {

		gl_FragDepth = texture( depthColor, vec3( coord.x - 1.0, coord.y, 1 ) ).r;

	} else {

		gl_FragDepth = texture( depthColor, vec3( coord.x, coord.y, 0 ) ).r;

	}

}`,rc=class{constructor(){this.texture=null,this.mesh=null,this.depthNear=0,this.depthFar=0}init(e,t){if(this.texture===null){let i=new ya(e.texture);(e.depthNear!==t.depthNear||e.depthFar!==t.depthFar)&&(this.depthNear=e.depthNear,this.depthFar=e.depthFar),this.texture=i}}getMesh(e){if(this.texture!==null&&this.mesh===null){let t=e.cameras[0].viewport,i=new $t({vertexShader:Jm,fragmentShader:Ym,uniforms:{depthColor:{value:this.texture},depthWidth:{value:t.z},depthHeight:{value:t.w}}});this.mesh=new Qt(new Ra(20,20),i)}return this.mesh}reset(){this.texture=null,this.mesh=null}getDepthTexture(){return this.texture}},Ac=class extends Ai{constructor(e,t){super();let i=this,a=null,s=1,r=null,A="local-floor",o=1,c=null,h=null,l=null,m=null,f=null,u=null,p=typeof XRWebGLBinding<"u",g=new rc,d={},b=t.getContextAttributes(),E=null,I=null,C=[],x=[],v=new Ae,_=null,M=new yt;M.viewport=new lt;let B=new yt;B.viewport=new lt;let D=[M,B],R=new Ar,P=null,G=null;this.cameraAutoUpdate=!0,this.enabled=!1,this.isPresenting=!1,this.getController=function(j){let J=C[j];return J===void 0&&(J=new Fn,C[j]=J),J.getTargetRaySpace()},this.getControllerGrip=function(j){let J=C[j];return J===void 0&&(J=new Fn,C[j]=J),J.getGripSpace()},this.getHand=function(j){let J=C[j];return J===void 0&&(J=new Fn,C[j]=J),J.getHandSpace()};function O(j){let J=x.indexOf(j.inputSource);if(J===-1)return;let ge=C[J];ge!==void 0&&(ge.update(j.inputSource,j.frame,c||r),ge.dispatchEvent({type:j.type,data:j.inputSource}))}function k(){a.removeEventListener("select",O),a.removeEventListener("selectstart",O),a.removeEventListener("selectend",O),a.removeEventListener("squeeze",O),a.removeEventListener("squeezestart",O),a.removeEventListener("squeezeend",O),a.removeEventListener("end",k),a.removeEventListener("inputsourceschange",K);for(let j=0;j<C.length;j++){let J=x[j];J!==null&&(x[j]=null,C[j].disconnect(J))}P=null,G=null,g.reset();for(let j in d)delete d[j];e.setRenderTarget(E),f=null,m=null,l=null,a=null,I=null,Ce.stop(),i.isPresenting=!1,e.setPixelRatio(_),e.setSize(v.width,v.height,!1),i.dispatchEvent({type:"sessionend"})}this.setFramebufferScaleFactor=function(j){s=j,i.isPresenting===!0&&console.warn("THREE.WebXRManager: Cannot change framebuffer scale while presenting.")},this.setReferenceSpaceType=function(j){A=j,i.isPresenting===!0&&console.warn("THREE.WebXRManager: Cannot change reference space type while presenting.")},this.getReferenceSpace=function(){return c||r},this.setReferenceSpace=function(j){c=j},this.getBaseLayer=function(){return m!==null?m:f},this.getBinding=function(){return l===null&&p&&(l=new XRWebGLBinding(a,t)),l},this.getFrame=function(){return u},this.getSession=function(){return a},this.setSession=async function(j){if(a=j,a!==null){if(E=e.getRenderTarget(),a.addEventListener("select",O),a.addEventListener("selectstart",O),a.addEventListener("selectend",O),a.addEventListener("squeeze",O),a.addEventListener("squeezestart",O),a.addEventListener("squeezeend",O),a.addEventListener("end",k),a.addEventListener("inputsourceschange",K),b.xrCompatible!==!0&&await t.makeXRCompatible(),_=e.getPixelRatio(),e.getSize(v),p&&"createProjectionLayer"in XRWebGLBinding.prototype){let ge=null,ye=null,Be=null;b.depth&&(Be=b.stencil?t.DEPTH24_STENCIL8:t.DEPTH_COMPONENT24,ge=b.stencil?Gn:wn,ye=b.stencil?On:ki);let Ve={colorFormat:t.RGBA8,depthFormat:Be,scaleFactor:s};l=this.getBinding(),m=l.createProjectionLayer(Ve),a.updateRenderState({layers:[m]}),e.setPixelRatio(1),e.setSize(m.textureWidth,m.textureHeight,!1),I=new oi(m.textureWidth,m.textureHeight,{format:qt,type:ei,depthTexture:new Ca(m.textureWidth,m.textureHeight,ye,void 0,void 0,void 0,void 0,void 0,void 0,ge),stencilBuffer:b.stencil,colorSpace:e.outputColorSpace,samples:b.antialias?4:0,resolveDepthBuffer:m.ignoreDepthValues===!1,resolveStencilBuffer:m.ignoreDepthValues===!1})}else{let ge={antialias:b.antialias,alpha:!0,depth:b.depth,stencil:b.stencil,framebufferScaleFactor:s};f=new XRWebGLLayer(a,t,ge),a.updateRenderState({baseLayer:f}),e.setPixelRatio(1),e.setSize(f.framebufferWidth,f.framebufferHeight,!1),I=new oi(f.framebufferWidth,f.framebufferHeight,{format:qt,type:ei,colorSpace:e.outputColorSpace,stencilBuffer:b.stencil,resolveDepthBuffer:f.ignoreDepthValues===!1,resolveStencilBuffer:f.ignoreDepthValues===!1})}I.isXRRenderTarget=!0,this.setFoveation(o),c=null,r=await a.requestReferenceSpace(A),Ce.setContext(a),Ce.start(),i.isPresenting=!0,i.dispatchEvent({type:"sessionstart"})}},this.getEnvironmentBlendMode=function(){if(a!==null)return a.environmentBlendMode},this.getDepthTexture=function(){return g.getDepthTexture()};function K(j){for(let J=0;J<j.removed.length;J++){let ge=j.removed[J],ye=x.indexOf(ge);ye>=0&&(x[ye]=null,C[ye].disconnect(ge))}for(let J=0;J<j.added.length;J++){let ge=j.added[J],ye=x.indexOf(ge);if(ye===-1){for(let Ve=0;Ve<C.length;Ve++)if(Ve>=x.length){x.push(ge),ye=Ve;break}else if(x[Ve]===null){x[Ve]=ge,ye=Ve;break}if(ye===-1)break}let Be=C[ye];Be&&Be.connect(ge)}}let H=new T,ee=new T;function oe(j,J,ge){H.setFromMatrixPosition(J.matrixWorld),ee.setFromMatrixPosition(ge.matrixWorld);let ye=H.distanceTo(ee),Be=J.projectionMatrix.elements,Ve=ge.projectionMatrix.elements,at=Be[14]/(Be[10]-1),Q=Be[14]/(Be[10]+1),ie=(Be[9]+1)/Be[5],Z=(Be[9]-1)/Be[5],X=(Be[8]-1)/Be[0],Y=(Ve[8]+1)/Ve[0],de=at*X,ne=at*Y,fe=ye/(-X+Y),Oe=fe*-X;if(J.matrixWorld.decompose(j.position,j.quaternion,j.scale),j.translateX(Oe),j.translateZ(fe),j.matrixWorld.compose(j.position,j.quaternion,j.scale),j.matrixWorldInverse.copy(j.matrixWorld).invert(),Be[10]===-1)j.projectionMatrix.copy(J.projectionMatrix),j.projectionMatrixInverse.copy(J.projectionMatrixInverse);else{let Le=at+fe,w=Q+fe,y=de-Oe,L=ne+(ye-Oe),q=ie*Q/w*Le,te=Z*Q/w*Le;j.projectionMatrix.makePerspective(y,L,q,te,Le,w),j.projectionMatrixInverse.copy(j.projectionMatrix).invert()}}function le(j,J){J===null?j.matrixWorld.copy(j.matrix):j.matrixWorld.multiplyMatrices(J.matrixWorld,j.matrix),j.matrixWorldInverse.copy(j.matrixWorld).invert()}this.updateCamera=function(j){if(a===null)return;let J=j.near,ge=j.far;g.texture!==null&&(g.depthNear>0&&(J=g.depthNear),g.depthFar>0&&(ge=g.depthFar)),R.near=B.near=M.near=J,R.far=B.far=M.far=ge,(P!==R.near||G!==R.far)&&(a.updateRenderState({depthNear:R.near,depthFar:R.far}),P=R.near,G=R.far),R.layers.mask=j.layers.mask|6,M.layers.mask=R.layers.mask&3,B.layers.mask=R.layers.mask&5;let ye=j.parent,Be=R.cameras;le(R,ye);for(let Ve=0;Ve<Be.length;Ve++)le(Be[Ve],ye);Be.length===2?oe(R,M,B):R.projectionMatrix.copy(M.projectionMatrix),Ee(j,R,ye)};function Ee(j,J,ge){ge===null?j.matrix.copy(J.matrixWorld):(j.matrix.copy(ge.matrixWorld),j.matrix.invert(),j.matrix.multiply(J.matrixWorld)),j.matrix.decompose(j.position,j.quaternion,j.scale),j.updateMatrixWorld(!0),j.projectionMatrix.copy(J.projectionMatrix),j.projectionMatrixInverse.copy(J.projectionMatrixInverse),j.isPerspectiveCamera&&(j.fov=_n*2*Math.atan(1/j.projectionMatrix.elements[5]),j.zoom=1)}this.getCamera=function(){return R},this.getFoveation=function(){if(!(m===null&&f===null))return o},this.setFoveation=function(j){o=j,m!==null&&(m.fixedFoveation=j),f!==null&&f.fixedFoveation!==void 0&&(f.fixedFoveation=j)},this.hasDepthSensing=function(){return g.texture!==null},this.getDepthSensingMesh=function(){return g.getMesh(R)},this.getCameraTexture=function(j){return d[j]};let Ue=null;function Qe(j,J){if(h=J.getViewerPose(c||r),u=J,h!==null){let ge=h.views;f!==null&&(e.setRenderTargetFramebuffer(I,f.framebuffer),e.setRenderTarget(I));let ye=!1;ge.length!==R.cameras.length&&(R.cameras.length=0,ye=!0);for(let Q=0;Q<ge.length;Q++){let ie=ge[Q],Z=null;if(f!==null)Z=f.getViewport(ie);else{let Y=l.getViewSubImage(m,ie);Z=Y.viewport,Q===0&&(e.setRenderTargetTextures(I,Y.colorTexture,Y.depthStencilTexture),e.setRenderTarget(I))}let X=D[Q];X===void 0&&(X=new yt,X.layers.enable(Q),X.viewport=new lt,D[Q]=X),X.matrix.fromArray(ie.transform.matrix),X.matrix.decompose(X.position,X.quaternion,X.scale),X.projectionMatrix.fromArray(ie.projectionMatrix),X.projectionMatrixInverse.copy(X.projectionMatrix).invert(),X.viewport.set(Z.x,Z.y,Z.width,Z.height),Q===0&&(R.matrix.copy(X.matrix),R.matrix.decompose(R.position,R.quaternion,R.scale)),ye===!0&&R.cameras.push(X)}let Be=a.enabledFeatures;if(Be&&Be.includes("depth-sensing")&&a.depthUsage=="gpu-optimized"&&p){l=i.getBinding();let Q=l.getDepthInformation(ge[0]);Q&&Q.isValid&&Q.texture&&g.init(Q,a.renderState)}if(Be&&Be.includes("camera-access")&&p){e.state.unbindTexture(),l=i.getBinding();for(let Q=0;Q<ge.length;Q++){let ie=ge[Q].camera;if(ie){let Z=d[ie];Z||(Z=new ya,d[ie]=Z);let X=l.getCameraImage(ie);Z.sourceTexture=X}}}}for(let ge=0;ge<C.length;ge++){let ye=x[ge],Be=C[ge];ye!==null&&Be!==void 0&&Be.update(ye,J,c||r)}Ue&&Ue(j,J),J.detectedPlanes&&i.dispatchEvent({type:"planesdetected",data:J}),u=null}let Ce=new wl;Ce.setAnimationLoop(Qe),this.setAnimationLoop=function(j){Ue=j},this.dispose=function(){}}},an=new zt,Xm=new Ke;function Zm(n,e){function t(g,d){g.matrixAutoUpdate===!0&&g.updateMatrix(),d.value.copy(g.matrix)}function i(g,d){d.color.getRGB(g.fogColor.value,zo(n)),d.isFog?(g.fogNear.value=d.near,g.fogFar.value=d.far):d.isFogExp2&&(g.fogDensity.value=d.density)}function a(g,d,b,E,I){d.isMeshBasicMaterial||d.isMeshLambertMaterial?s(g,d):d.isMeshToonMaterial?(s(g,d),l(g,d)):d.isMeshPhongMaterial?(s(g,d),h(g,d)):d.isMeshStandardMaterial?(s(g,d),m(g,d),d.isMeshPhysicalMaterial&&f(g,d,I)):d.isMeshMatcapMaterial?(s(g,d),u(g,d)):d.isMeshDepthMaterial?s(g,d):d.isMeshDistanceMaterial?(s(g,d),p(g,d)):d.isMeshNormalMaterial?s(g,d):d.isLineBasicMaterial?(r(g,d),d.isLineDashedMaterial&&A(g,d)):d.isPointsMaterial?o(g,d,b,E):d.isSpriteMaterial?c(g,d):d.isShadowMaterial?(g.color.value.copy(d.color),g.opacity.value=d.opacity):d.isShaderMaterial&&(d.uniformsNeedUpdate=!1)}function s(g,d){g.opacity.value=d.opacity,d.color&&g.diffuse.value.copy(d.color),d.emissive&&g.emissive.value.copy(d.emissive).multiplyScalar(d.emissiveIntensity),d.map&&(g.map.value=d.map,t(d.map,g.mapTransform)),d.alphaMap&&(g.alphaMap.value=d.alphaMap,t(d.alphaMap,g.alphaMapTransform)),d.bumpMap&&(g.bumpMap.value=d.bumpMap,t(d.bumpMap,g.bumpMapTransform),g.bumpScale.value=d.bumpScale,d.side===wt&&(g.bumpScale.value*=-1)),d.normalMap&&(g.normalMap.value=d.normalMap,t(d.normalMap,g.normalMapTransform),g.normalScale.value.copy(d.normalScale),d.side===wt&&g.normalScale.value.negate()),d.displacementMap&&(g.displacementMap.value=d.displacementMap,t(d.displacementMap,g.displacementMapTransform),g.displacementScale.value=d.displacementScale,g.displacementBias.value=d.displacementBias),d.emissiveMap&&(g.emissiveMap.value=d.emissiveMap,t(d.emissiveMap,g.emissiveMapTransform)),d.specularMap&&(g.specularMap.value=d.specularMap,t(d.specularMap,g.specularMapTransform)),d.alphaTest>0&&(g.alphaTest.value=d.alphaTest);let b=e.get(d),E=b.envMap,I=b.envMapRotation;E&&(g.envMap.value=E,an.copy(I),an.x*=-1,an.y*=-1,an.z*=-1,E.isCubeTexture&&E.isRenderTargetTexture===!1&&(an.y*=-1,an.z*=-1),g.envMapRotation.value.setFromMatrix4(Xm.makeRotationFromEuler(an)),g.flipEnvMap.value=E.isCubeTexture&&E.isRenderTargetTexture===!1?-1:1,g.reflectivity.value=d.reflectivity,g.ior.value=d.ior,g.refractionRatio.value=d.refractionRatio),d.lightMap&&(g.lightMap.value=d.lightMap,g.lightMapIntensity.value=d.lightMapIntensity,t(d.lightMap,g.lightMapTransform)),d.aoMap&&(g.aoMap.value=d.aoMap,g.aoMapIntensity.value=d.aoMapIntensity,t(d.aoMap,g.aoMapTransform))}function r(g,d){g.diffuse.value.copy(d.color),g.opacity.value=d.opacity,d.map&&(g.map.value=d.map,t(d.map,g.mapTransform))}function A(g,d){g.dashSize.value=d.dashSize,g.totalSize.value=d.dashSize+d.gapSize,g.scale.value=d.scale}function o(g,d,b,E){g.diffuse.value.copy(d.color),g.opacity.value=d.opacity,g.size.value=d.size*b,g.scale.value=E*.5,d.map&&(g.map.value=d.map,t(d.map,g.uvTransform)),d.alphaMap&&(g.alphaMap.value=d.alphaMap,t(d.alphaMap,g.alphaMapTransform)),d.alphaTest>0&&(g.alphaTest.value=d.alphaTest)}function c(g,d){g.diffuse.value.copy(d.color),g.opacity.value=d.opacity,g.rotation.value=d.rotation,d.map&&(g.map.value=d.map,t(d.map,g.mapTransform)),d.alphaMap&&(g.alphaMap.value=d.alphaMap,t(d.alphaMap,g.alphaMapTransform)),d.alphaTest>0&&(g.alphaTest.value=d.alphaTest)}function h(g,d){g.specular.value.copy(d.specular),g.shininess.value=Math.max(d.shininess,1e-4)}function l(g,d){d.gradientMap&&(g.gradientMap.value=d.gradientMap)}function m(g,d){g.metalness.value=d.metalness,d.metalnessMap&&(g.metalnessMap.value=d.metalnessMap,t(d.metalnessMap,g.metalnessMapTransform)),g.roughness.value=d.roughness,d.roughnessMap&&(g.roughnessMap.value=d.roughnessMap,t(d.roughnessMap,g.roughnessMapTransform)),d.envMap&&(g.envMapIntensity.value=d.envMapIntensity)}function f(g,d,b){g.ior.value=d.ior,d.sheen>0&&(g.sheenColor.value.copy(d.sheenColor).multiplyScalar(d.sheen),g.sheenRoughness.value=d.sheenRoughness,d.sheenColorMap&&(g.sheenColorMap.value=d.sheenColorMap,t(d.sheenColorMap,g.sheenColorMapTransform)),d.sheenRoughnessMap&&(g.sheenRoughnessMap.value=d.sheenRoughnessMap,t(d.sheenRoughnessMap,g.sheenRoughnessMapTransform))),d.clearcoat>0&&(g.clearcoat.value=d.clearcoat,g.clearcoatRoughness.value=d.clearcoatRoughness,d.clearcoatMap&&(g.clearcoatMap.value=d.clearcoatMap,t(d.clearcoatMap,g.clearcoatMapTransform)),d.clearcoatRoughnessMap&&(g.clearcoatRoughnessMap.value=d.clearcoatRoughnessMap,t(d.clearcoatRoughnessMap,g.clearcoatRoughnessMapTransform)),d.clearcoatNormalMap&&(g.clearcoatNormalMap.value=d.clearcoatNormalMap,t(d.clearcoatNormalMap,g.clearcoatNormalMapTransform),g.clearcoatNormalScale.value.copy(d.clearcoatNormalScale),d.side===wt&&g.clearcoatNormalScale.value.negate())),d.dispersion>0&&(g.dispersion.value=d.dispersion),d.iridescence>0&&(g.iridescence.value=d.iridescence,g.iridescenceIOR.value=d.iridescenceIOR,g.iridescenceThicknessMinimum.value=d.iridescenceThicknessRange[0],g.iridescenceThicknessMaximum.value=d.iridescenceThicknessRange[1],d.iridescenceMap&&(g.iridescenceMap.value=d.iridescenceMap,t(d.iridescenceMap,g.iridescenceMapTransform)),d.iridescenceThicknessMap&&(g.iridescenceThicknessMap.value=d.iridescenceThicknessMap,t(d.iridescenceThicknessMap,g.iridescenceThicknessMapTransform))),d.transmission>0&&(g.transmission.value=d.transmission,g.transmissionSamplerMap.value=b.texture,g.transmissionSamplerSize.value.set(b.width,b.height),d.transmissionMap&&(g.transmissionMap.value=d.transmissionMap,t(d.transmissionMap,g.transmissionMapTransform)),g.thickness.value=d.thickness,d.thicknessMap&&(g.thicknessMap.value=d.thicknessMap,t(d.thicknessMap,g.thicknessMapTransform)),g.attenuationDistance.value=d.attenuationDistance,g.attenuationColor.value.copy(d.attenuationColor)),d.anisotropy>0&&(g.anisotropyVector.value.set(d.anisotropy*Math.cos(d.anisotropyRotation),d.anisotropy*Math.sin(d.anisotropyRotation)),d.anisotropyMap&&(g.anisotropyMap.value=d.anisotropyMap,t(d.anisotropyMap,g.anisotropyMapTransform))),g.specularIntensity.value=d.specularIntensity,g.specularColor.value.copy(d.specularColor),d.specularColorMap&&(g.specularColorMap.value=d.specularColorMap,t(d.specularColorMap,g.specularColorMapTransform)),d.specularIntensityMap&&(g.specularIntensityMap.value=d.specularIntensityMap,t(d.specularIntensityMap,g.specularIntensityMapTransform))}function u(g,d){d.matcap&&(g.matcap.value=d.matcap)}function p(g,d){let b=e.get(d).light;g.referencePosition.value.setFromMatrixPosition(b.matrixWorld),g.nearDistance.value=b.shadow.camera.near,g.farDistance.value=b.shadow.camera.far}return{refreshFogUniforms:i,refreshMaterialUniforms:a}}function $m(n,e,t,i){let a={},s={},r=[],A=n.getParameter(n.MAX_UNIFORM_BUFFER_BINDINGS);function o(b,E){let I=E.program;i.uniformBlockBinding(b,I)}function c(b,E){let I=a[b.id];I===void 0&&(u(b),I=h(b),a[b.id]=I,b.addEventListener("dispose",g));let C=E.program;i.updateUBOMapping(b,C);let x=e.render.frame;s[b.id]!==x&&(m(b),s[b.id]=x)}function h(b){let E=l();b.__bindingPointIndex=E;let I=n.createBuffer(),C=b.__size,x=b.usage;return n.bindBuffer(n.UNIFORM_BUFFER,I),n.bufferData(n.UNIFORM_BUFFER,C,x),n.bindBuffer(n.UNIFORM_BUFFER,null),n.bindBufferBase(n.UNIFORM_BUFFER,E,I),I}function l(){for(let b=0;b<A;b++)if(r.indexOf(b)===-1)return r.push(b),b;return console.error("THREE.WebGLRenderer: Maximum number of simultaneously usable uniforms groups reached."),0}function m(b){let E=a[b.id],I=b.uniforms,C=b.__cache;n.bindBuffer(n.UNIFORM_BUFFER,E);for(let x=0,v=I.length;x<v;x++){let _=Array.isArray(I[x])?I[x]:[I[x]];for(let M=0,B=_.length;M<B;M++){let D=_[M];if(f(D,x,M,C)===!0){let R=D.__offset,P=Array.isArray(D.value)?D.value:[D.value],G=0;for(let O=0;O<P.length;O++){let k=P[O],K=p(k);typeof k=="number"||typeof k=="boolean"?(D.__data[0]=k,n.bufferSubData(n.UNIFORM_BUFFER,R+G,D.__data)):k.isMatrix3?(D.__data[0]=k.elements[0],D.__data[1]=k.elements[1],D.__data[2]=k.elements[2],D.__data[3]=0,D.__data[4]=k.elements[3],D.__data[5]=k.elements[4],D.__data[6]=k.elements[5],D.__data[7]=0,D.__data[8]=k.elements[6],D.__data[9]=k.elements[7],D.__data[10]=k.elements[8],D.__data[11]=0):(k.toArray(D.__data,G),G+=K.storage/Float32Array.BYTES_PER_ELEMENT)}n.bufferSubData(n.UNIFORM_BUFFER,R,D.__data)}}}n.bindBuffer(n.UNIFORM_BUFFER,null)}function f(b,E,I,C){let x=b.value,v=E+"_"+I;if(C[v]===void 0)return typeof x=="number"||typeof x=="boolean"?C[v]=x:C[v]=x.clone(),!0;{let _=C[v];if(typeof x=="number"||typeof x=="boolean"){if(_!==x)return C[v]=x,!0}else if(_.equals(x)===!1)return _.copy(x),!0}return!1}function u(b){let E=b.uniforms,I=0,C=16;for(let v=0,_=E.length;v<_;v++){let M=Array.isArray(E[v])?E[v]:[E[v]];for(let B=0,D=M.length;B<D;B++){let R=M[B],P=Array.isArray(R.value)?R.value:[R.value];for(let G=0,O=P.length;G<O;G++){let k=P[G],K=p(k),H=I%C,ee=H%K.boundary,oe=H+ee;I+=ee,oe!==0&&C-oe<K.storage&&(I+=C-oe),R.__data=new Float32Array(K.storage/Float32Array.BYTES_PER_ELEMENT),R.__offset=I,I+=K.storage}}}let x=I%C;return x>0&&(I+=C-x),b.__size=I,b.__cache={},this}function p(b){let E={boundary:0,storage:0};return typeof b=="number"||typeof b=="boolean"?(E.boundary=4,E.storage=4):b.isVector2?(E.boundary=8,E.storage=8):b.isVector3||b.isColor?(E.boundary=16,E.storage=12):b.isVector4?(E.boundary=16,E.storage=16):b.isMatrix3?(E.boundary=48,E.storage=48):b.isMatrix4?(E.boundary=64,E.storage=64):b.isTexture?console.warn("THREE.WebGLRenderer: Texture samplers can not be part of an uniforms group."):console.warn("THREE.WebGLRenderer: Unsupported uniform value type.",b),E}function g(b){let E=b.target;E.removeEventListener("dispose",g);let I=r.indexOf(E.__bindingPointIndex);r.splice(I,1),n.deleteBuffer(a[E.id]),delete a[E.id],delete s[E.id]}function d(){for(let b in a)n.deleteBuffer(a[b]);r=[],a={},s={}}return{bind:o,update:c,dispose:d}}var vl=class{constructor(e={}){let{canvas:t=Kh(),context:i=null,depth:a=!0,stencil:s=!1,alpha:r=!1,antialias:A=!1,premultipliedAlpha:o=!0,preserveDrawingBuffer:c=!1,powerPreference:h="default",failIfMajorPerformanceCaveat:l=!1,reversedDepthBuffer:m=!1}=e;this.isWebGLRenderer=!0;let f;if(i!==null){if(typeof WebGLRenderingContext<"u"&&i instanceof WebGLRenderingContext)throw new Error("THREE.WebGLRenderer: WebGL 1 is not supported since r163.");f=i.getContextAttributes().alpha}else f=r;let u=new Uint32Array(4),p=new Int32Array(4),g=null,d=null,b=[],E=[];this.domElement=t,this.debug={checkShaderErrors:!0,onShaderError:null},this.autoClear=!0,this.autoClearColor=!0,this.autoClearDepth=!0,this.autoClearStencil=!0,this.sortObjects=!0,this.clippingPlanes=[],this.localClippingEnabled=!1,this.toneMapping=Mi,this.toneMappingExposure=1,this.transmissionResolutionScale=1;let I=this,C=!1;this._outputColorSpace=Pt;let x=0,v=0,_=null,M=-1,B=null,D=new lt,R=new lt,P=null,G=new He(0),O=0,k=t.width,K=t.height,H=1,ee=null,oe=null,le=new lt(0,0,k,K),Ee=new lt(0,0,k,K),Ue=!1,Qe=new Un,Ce=!1,j=!1,J=new Ke,ge=new T,ye=new lt,Be={background:null,fog:null,environment:null,overrideMaterial:null,isScene:!0},Ve=!1;function at(){return _===null?H:1}let Q=i;function ie(S,U){return t.getContext(S,U)}try{let S={alpha:!0,depth:a,stencil:s,antialias:A,premultipliedAlpha:o,preserveDrawingBuffer:c,powerPreference:h,failIfMajorPerformanceCaveat:l};if("setAttribute"in t&&t.setAttribute("data-engine",`three.js r${"180"}`),t.addEventListener("webglcontextlost",ue,!1),t.addEventListener("webglcontextrestored",Me,!1),t.addEventListener("webglcontextcreationerror",se,!1),Q===null){let U="webgl2";if(Q=ie(U,S),Q===null)throw ie(U)?new Error("Error creating WebGL context with your selected attributes."):new Error("Error creating WebGL context.")}}catch(S){throw console.error("THREE.WebGLRenderer: "+S.message),S}let Z,X,Y,de,ne,fe,Oe,Le,w,y,L,q,te,W,De,he,ve,we,ae,Ie,Pe,Te,me,qe;function F(){Z=new mp(Q),Z.init(),Te=new Km(Q,Z),X=new hp(Q,Z,e,Te),Y=new jm(Q,Z),X.reversedDepthBuffer&&m&&Y.buffers.depth.setReversed(!0),de=new Ep(Q),ne=new Rm,fe=new Wm(Q,Z,Y,ne,X,Te,de),Oe=new dp(I),Le=new pp(I),w=new Sf(Q),me=new op(Q,w),y=new bp(Q,w,de,me),L=new yp(Q,y,w,de),ae=new Cp(Q,X,fe),he=new lp(ne),q=new Tm(I,Oe,Le,Z,X,me,he),te=new Zm(I,ne),W=new Um,De=new Gm(Z),we=new Ap(I,Oe,Le,Y,L,f,o),ve=new Vm(I,L,X),qe=new $m(Q,de,X,Y),Ie=new cp(Q,Z,de),Pe=new Ip(Q,Z,de),de.programs=q.programs,I.capabilities=X,I.extensions=Z,I.properties=ne,I.renderLists=W,I.shadowMap=ve,I.state=Y,I.info=de}F();let ce=new Ac(I,Q);this.xr=ce,this.getContext=function(){return Q},this.getContextAttributes=function(){return Q.getContextAttributes()},this.forceContextLoss=function(){let S=Z.get("WEBGL_lose_context");S&&S.loseContext()},this.forceContextRestore=function(){let S=Z.get("WEBGL_lose_context");S&&S.restoreContext()},this.getPixelRatio=function(){return H},this.setPixelRatio=function(S){S!==void 0&&(H=S,this.setSize(k,K,!1))},this.getSize=function(S){return S.set(k,K)},this.setSize=function(S,U,z=!0){if(ce.isPresenting){console.warn("THREE.WebGLRenderer: Can't change size while VR device is presenting.");return}k=S,K=U,t.width=Math.floor(S*H),t.height=Math.floor(U*H),z===!0&&(t.style.width=S+"px",t.style.height=U+"px"),this.setViewport(0,0,S,U)},this.getDrawingBufferSize=function(S){return S.set(k*H,K*H).floor()},this.setDrawingBufferSize=function(S,U,z){k=S,K=U,H=z,t.width=Math.floor(S*z),t.height=Math.floor(U*z),this.setViewport(0,0,S,U)},this.getCurrentViewport=function(S){return S.copy(D)},this.getViewport=function(S){return S.copy(le)},this.setViewport=function(S,U,z,V){S.isVector4?le.set(S.x,S.y,S.z,S.w):le.set(S,U,z,V),Y.viewport(D.copy(le).multiplyScalar(H).round())},this.getScissor=function(S){return S.copy(Ee)},this.setScissor=function(S,U,z,V){S.isVector4?Ee.set(S.x,S.y,S.z,S.w):Ee.set(S,U,z,V),Y.scissor(R.copy(Ee).multiplyScalar(H).round())},this.getScissorTest=function(){return Ue},this.setScissorTest=function(S){Y.setScissorTest(Ue=S)},this.setOpaqueSort=function(S){ee=S},this.setTransparentSort=function(S){oe=S},this.getClearColor=function(S){return S.copy(we.getClearColor())},this.setClearColor=function(){we.setClearColor(...arguments)},this.getClearAlpha=function(){return we.getClearAlpha()},this.setClearAlpha=function(){we.setClearAlpha(...arguments)},this.clear=function(S=!0,U=!0,z=!0){let V=0;if(S){let N=!1;if(_!==null){let re=_.texture.format;N=re===Mr||re===xr||re===Br}if(N){let re=_.texture.type,be=re===ei||re===ki||re===kn||re===On||re===Er||re===Cr,Se=we.getClearColor(),xe=we.getClearAlpha(),Ne=Se.r,ke=Se.g,Re=Se.b;be?(u[0]=Ne,u[1]=ke,u[2]=Re,u[3]=xe,Q.clearBufferuiv(Q.COLOR,0,u)):(p[0]=Ne,p[1]=ke,p[2]=Re,p[3]=xe,Q.clearBufferiv(Q.COLOR,0,p))}else V|=Q.COLOR_BUFFER_BIT}U&&(V|=Q.DEPTH_BUFFER_BIT),z&&(V|=Q.STENCIL_BUFFER_BIT,this.state.buffers.stencil.setMask(4294967295)),Q.clear(V)},this.clearColor=function(){this.clear(!0,!1,!1)},this.clearDepth=function(){this.clear(!1,!0,!1)},this.clearStencil=function(){this.clear(!1,!1,!0)},this.dispose=function(){t.removeEventListener("webglcontextlost",ue,!1),t.removeEventListener("webglcontextrestored",Me,!1),t.removeEventListener("webglcontextcreationerror",se,!1),we.dispose(),W.dispose(),De.dispose(),ne.dispose(),Oe.dispose(),Le.dispose(),L.dispose(),me.dispose(),qe.dispose(),q.dispose(),ce.dispose(),ce.removeEventListener("sessionstart",ni),ce.removeEventListener("sessionend",Ic),Li.stop()};function ue(S){S.preventDefault(),console.log("THREE.WebGLRenderer: Context Lost."),C=!0}function Me(){console.log("THREE.WebGLRenderer: Context Restored."),C=!1;let S=de.autoReset,U=ve.enabled,z=ve.autoUpdate,V=ve.needsUpdate,N=ve.type;F(),de.autoReset=S,ve.enabled=U,ve.autoUpdate=z,ve.needsUpdate=V,ve.type=N}function se(S){console.error("THREE.WebGLRenderer: A WebGL context could not be created. Reason: ",S.statusMessage)}function $(S){let U=S.target;U.removeEventListener("dispose",$),_e(U)}function _e(S){Ge(S),ne.remove(S)}function Ge(S){let U=ne.get(S).programs;U!==void 0&&(U.forEach(function(z){q.releaseProgram(z)}),S.isShaderMaterial&&q.releaseShaderCache(S))}this.renderBufferDirect=function(S,U,z,V,N,re){U===null&&(U=Be);let be=N.isMesh&&N.matrixWorld.determinant()<0,Se=Wl(S,U,z,V,N);Y.setMaterial(V,be);let xe=z.index,Ne=1;if(V.wireframe===!0){if(xe=y.getWireframeAttribute(z),xe===void 0)return;Ne=2}let ke=z.drawRange,Re=z.attributes.position,Ye=ke.start*Ne,it=(ke.start+ke.count)*Ne;re!==null&&(Ye=Math.max(Ye,re.start*Ne),it=Math.min(it,(re.start+re.count)*Ne)),xe!==null?(Ye=Math.max(Ye,0),it=Math.min(it,xe.count)):Re!=null&&(Ye=Math.max(Ye,0),it=Math.min(it,Re.count));let dt=it-Ye;if(dt<0||dt===1/0)return;me.setup(N,V,Se,z,xe);let rt,nt=Ie;if(xe!==null&&(rt=w.get(xe),nt=Pe,nt.setIndex(rt)),N.isMesh)V.wireframe===!0?(Y.setLineWidth(V.wireframeLinewidth*at()),nt.setMode(Q.LINES)):nt.setMode(Q.TRIANGLES);else if(N.isLine){let Fe=V.linewidth;Fe===void 0&&(Fe=1),Y.setLineWidth(Fe*at()),N.isLineSegments?nt.setMode(Q.LINES):N.isLineLoop?nt.setMode(Q.LINE_LOOP):nt.setMode(Q.LINE_STRIP)}else N.isPoints?nt.setMode(Q.POINTS):N.isSprite&&nt.setMode(Q.TRIANGLES);if(N.isBatchedMesh)if(N._multiDrawInstances!==null)Dn("THREE.WebGLRenderer: renderMultiDrawInstances has been deprecated and will be removed in r184. Append to renderMultiDraw arguments and use indirection."),nt.renderMultiDrawInstances(N._multiDrawStarts,N._multiDrawCounts,N._multiDrawCount,N._multiDrawInstances);else if(Z.get("WEBGL_multi_draw"))nt.renderMultiDraw(N._multiDrawStarts,N._multiDrawCounts,N._multiDrawCount);else{let Fe=N._multiDrawStarts,ot=N._multiDrawCounts,Ze=N._multiDrawCount,Rt=xe?w.get(xe).bytesPerElement:1,cn=ne.get(V).currentProgram.getUniforms();for(let Ft=0;Ft<Ze;Ft++)cn.setValue(Q,"_gl_DrawID",Ft),nt.render(Fe[Ft]/Rt,ot[Ft])}else if(N.isInstancedMesh)nt.renderInstances(Ye,dt,N.count);else if(z.isInstancedBufferGeometry){let Fe=z._maxInstanceCount!==void 0?z._maxInstanceCount:1/0,ot=Math.min(z.instanceCount,Fe);nt.renderInstances(Ye,dt,ot)}else nt.render(Ye,dt)};function st(S,U,z){S.transparent===!0&&S.side===di&&S.forceSinglePass===!1?(S.side=wt,S.needsUpdate=!0,Wa(S,U,z),S.side=yi,S.needsUpdate=!0,Wa(S,U,z),S.side=di):Wa(S,U,z)}this.compile=function(S,U,z=null){z===null&&(z=S),d=De.get(z),d.init(U),E.push(d),z.traverseVisible(function(N){N.isLight&&N.layers.test(U.layers)&&(d.pushLight(N),N.castShadow&&d.pushShadow(N))}),S!==z&&S.traverseVisible(function(N){N.isLight&&N.layers.test(U.layers)&&(d.pushLight(N),N.castShadow&&d.pushShadow(N))}),d.setupLights();let V=new Set;return S.traverse(function(N){if(!(N.isMesh||N.isPoints||N.isLine||N.isSprite))return;let re=N.material;if(re)if(Array.isArray(re))for(let be=0;be<re.length;be++){let Se=re[be];st(Se,z,N),V.add(Se)}else st(re,z,N),V.add(re)}),d=E.pop(),V},this.compileAsync=function(S,U,z=null){let V=this.compile(S,U,z);return new Promise(N=>{function re(){if(V.forEach(function(be){ne.get(be).currentProgram.isReady()&&V.delete(be)}),V.size===0){N(S);return}setTimeout(re,10)}Z.get("KHR_parallel_shader_compile")!==null?re():setTimeout(re,10)})};let $e=null;function ui(S){$e&&$e(S)}function ni(){Li.stop()}function Ic(){Li.start()}let Li=new wl;Li.setAnimationLoop(ui),typeof self<"u"&&Li.setContext(self),this.setAnimationLoop=function(S){$e=S,ce.setAnimationLoop(S),S===null?Li.stop():Li.start()},ce.addEventListener("sessionstart",ni),ce.addEventListener("sessionend",Ic),this.render=function(S,U){if(U!==void 0&&U.isCamera!==!0){console.error("THREE.WebGLRenderer.render: camera is not an instance of THREE.Camera.");return}if(C===!0)return;if(S.matrixWorldAutoUpdate===!0&&S.updateMatrixWorld(),U.parent===null&&U.matrixWorldAutoUpdate===!0&&U.updateMatrixWorld(),ce.enabled===!0&&ce.isPresenting===!0&&(ce.cameraAutoUpdate===!0&&ce.updateCamera(U),U=ce.getCamera()),S.isScene===!0&&S.onBeforeRender(I,S,U,_),d=De.get(S,E.length),d.init(U),E.push(d),J.multiplyMatrices(U.projectionMatrix,U.matrixWorldInverse),Qe.setFromProjectionMatrix(J,Xt,U.reversedDepth),j=this.localClippingEnabled,Ce=he.init(this.clippingPlanes,j),g=W.get(S,b.length),g.init(),b.push(g),ce.enabled===!0&&ce.isPresenting===!0){let re=I.xr.getDepthSensingMesh();re!==null&&fA(re,U,-1/0,I.sortObjects)}fA(S,U,0,I.sortObjects),g.finish(),I.sortObjects===!0&&g.sort(ee,oe),Ve=ce.enabled===!1||ce.isPresenting===!1||ce.hasDepthSensing()===!1,Ve&&we.addToRenderList(g,S),this.info.render.frame++,Ce===!0&&he.beginShadows();let z=d.state.shadowsArray;ve.render(z,S,U),Ce===!0&&he.endShadows(),this.info.autoReset===!0&&this.info.reset();let V=g.opaque,N=g.transmissive;if(d.setupLights(),U.isArrayCamera){let re=U.cameras;if(N.length>0)for(let be=0,Se=re.length;be<Se;be++){let xe=re[be];Cc(V,N,S,xe)}Ve&&we.render(S);for(let be=0,Se=re.length;be<Se;be++){let xe=re[be];Ec(g,S,xe,xe.viewport)}}else N.length>0&&Cc(V,N,S,U),Ve&&we.render(S),Ec(g,S,U);_!==null&&v===0&&(fe.updateMultisampleRenderTarget(_),fe.updateRenderTargetMipmap(_)),S.isScene===!0&&S.onAfterRender(I,S,U),me.resetDefaultState(),M=-1,B=null,E.pop(),E.length>0?(d=E[E.length-1],Ce===!0&&he.setGlobalState(I.clippingPlanes,d.state.camera)):d=null,b.pop(),b.length>0?g=b[b.length-1]:g=null};function fA(S,U,z,V){if(S.visible===!1)return;if(S.layers.test(U.layers)){if(S.isGroup)z=S.renderOrder;else if(S.isLOD)S.autoUpdate===!0&&S.update(U);else if(S.isLight)d.pushLight(S),S.castShadow&&d.pushShadow(S);else if(S.isSprite){if(!S.frustumCulled||Qe.intersectsSprite(S)){V&&ye.setFromMatrixPosition(S.matrixWorld).applyMatrix4(J);let be=L.update(S),Se=S.material;Se.visible&&g.push(S,be,Se,z,ye.z,null)}}else if((S.isMesh||S.isLine||S.isPoints)&&(!S.frustumCulled||Qe.intersectsObject(S))){let be=L.update(S),Se=S.material;if(V&&(S.boundingSphere!==void 0?(S.boundingSphere===null&&S.computeBoundingSphere(),ye.copy(S.boundingSphere.center)):(be.boundingSphere===null&&be.computeBoundingSphere(),ye.copy(be.boundingSphere.center)),ye.applyMatrix4(S.matrixWorld).applyMatrix4(J)),Array.isArray(Se)){let xe=be.groups;for(let Ne=0,ke=xe.length;Ne<ke;Ne++){let Re=xe[Ne],Ye=Se[Re.materialIndex];Ye&&Ye.visible&&g.push(S,be,Ye,z,ye.z,Re)}}else Se.visible&&g.push(S,be,Se,z,ye.z,null)}}let re=S.children;for(let be=0,Se=re.length;be<Se;be++)fA(re[be],U,z,V)}function Ec(S,U,z,V){let N=S.opaque,re=S.transmissive,be=S.transparent;d.setupLightsView(z),Ce===!0&&he.setGlobalState(I.clippingPlanes,z),V&&Y.viewport(D.copy(V)),N.length>0&&ja(N,U,z),re.length>0&&ja(re,U,z),be.length>0&&ja(be,U,z),Y.buffers.depth.setTest(!0),Y.buffers.depth.setMask(!0),Y.buffers.color.setMask(!0),Y.setPolygonOffset(!1)}function Cc(S,U,z,V){if((z.isScene===!0?z.overrideMaterial:null)!==null)return;d.state.transmissionRenderTarget[V.id]===void 0&&(d.state.transmissionRenderTarget[V.id]=new oi(1,1,{generateMipmaps:!0,type:Z.has("EXT_color_buffer_half_float")||Z.has("EXT_color_buffer_float")?Ln:ei,minFilter:Pi,samples:4,stencilBuffer:s,resolveDepthBuffer:!1,resolveStencilBuffer:!1,colorSpace:Xe.workingColorSpace}));let re=d.state.transmissionRenderTarget[V.id],be=V.viewport||D;re.setSize(be.z*I.transmissionResolutionScale,be.w*I.transmissionResolutionScale);let Se=I.getRenderTarget(),xe=I.getActiveCubeFace(),Ne=I.getActiveMipmapLevel();I.setRenderTarget(re),I.getClearColor(G),O=I.getClearAlpha(),O<1&&I.setClearColor(16777215,.5),I.clear(),Ve&&we.render(z);let ke=I.toneMapping;I.toneMapping=Mi;let Re=V.viewport;if(V.viewport!==void 0&&(V.viewport=void 0),d.setupLightsView(V),Ce===!0&&he.setGlobalState(I.clippingPlanes,V),ja(S,z,V),fe.updateMultisampleRenderTarget(re),fe.updateRenderTargetMipmap(re),Z.has("WEBGL_multisampled_render_to_texture")===!1){let Ye=!1;for(let it=0,dt=U.length;it<dt;it++){let rt=U[it],nt=rt.object,Fe=rt.geometry,ot=rt.material,Ze=rt.group;if(ot.side===di&&nt.layers.test(V.layers)){let Rt=ot.side;ot.side=wt,ot.needsUpdate=!0,yc(nt,z,V,Fe,ot,Ze),ot.side=Rt,ot.needsUpdate=!0,Ye=!0}}Ye===!0&&(fe.updateMultisampleRenderTarget(re),fe.updateRenderTargetMipmap(re))}I.setRenderTarget(Se,xe,Ne),I.setClearColor(G,O),Re!==void 0&&(V.viewport=Re),I.toneMapping=ke}function ja(S,U,z){let V=U.isScene===!0?U.overrideMaterial:null;for(let N=0,re=S.length;N<re;N++){let be=S[N],Se=be.object,xe=be.geometry,Ne=be.group,ke=be.material;ke.allowOverride===!0&&V!==null&&(ke=V),Se.layers.test(z.layers)&&yc(Se,U,z,xe,ke,Ne)}}function yc(S,U,z,V,N,re){S.onBeforeRender(I,U,z,V,N,re),S.modelViewMatrix.multiplyMatrices(z.matrixWorldInverse,S.matrixWorld),S.normalMatrix.getNormalMatrix(S.modelViewMatrix),N.onBeforeRender(I,U,z,V,S,re),N.transparent===!0&&N.side===di&&N.forceSinglePass===!1?(N.side=wt,N.needsUpdate=!0,I.renderBufferDirect(z,U,V,N,S,re),N.side=yi,N.needsUpdate=!0,I.renderBufferDirect(z,U,V,N,S,re),N.side=di):I.renderBufferDirect(z,U,V,N,S,re),S.onAfterRender(I,U,z,V,N,re)}function Wa(S,U,z){U.isScene!==!0&&(U=Be);let V=ne.get(S),N=d.state.lights,re=d.state.shadowsArray,be=N.state.version,Se=q.getParameters(S,N.state,re,U,z),xe=q.getProgramCacheKey(Se),Ne=V.programs;V.environment=S.isMeshStandardMaterial?U.environment:null,V.fog=U.fog,V.envMap=(S.isMeshStandardMaterial?Le:Oe).get(S.envMap||V.environment),V.envMapRotation=V.environment!==null&&S.envMap===null?U.environmentRotation:S.envMapRotation,Ne===void 0&&(S.addEventListener("dispose",$),Ne=new Map,V.programs=Ne);let ke=Ne.get(xe);if(ke!==void 0){if(V.currentProgram===ke&&V.lightsStateVersion===be)return xc(S,Se),ke}else Se.uniforms=q.getUniforms(S),S.onBeforeCompile(Se,I),ke=q.acquireProgram(Se,xe),Ne.set(xe,ke),V.uniforms=Se.uniforms;let Re=V.uniforms;return(!S.isShaderMaterial&&!S.isRawShaderMaterial||S.clipping===!0)&&(Re.clippingPlanes=he.uniform),xc(S,Se),V.needsLights=Jl(S),V.lightsStateVersion=be,V.needsLights&&(Re.ambientLightColor.value=N.state.ambient,Re.lightProbe.value=N.state.probe,Re.directionalLights.value=N.state.directional,Re.directionalLightShadows.value=N.state.directionalShadow,Re.spotLights.value=N.state.spot,Re.spotLightShadows.value=N.state.spotShadow,Re.rectAreaLights.value=N.state.rectArea,Re.ltc_1.value=N.state.rectAreaLTC1,Re.ltc_2.value=N.state.rectAreaLTC2,Re.pointLights.value=N.state.point,Re.pointLightShadows.value=N.state.pointShadow,Re.hemisphereLights.value=N.state.hemi,Re.directionalShadowMap.value=N.state.directionalShadowMap,Re.directionalShadowMatrix.value=N.state.directionalShadowMatrix,Re.spotShadowMap.value=N.state.spotShadowMap,Re.spotLightMatrix.value=N.state.spotLightMatrix,Re.spotLightMap.value=N.state.spotLightMap,Re.pointShadowMap.value=N.state.pointShadowMap,Re.pointShadowMatrix.value=N.state.pointShadowMatrix),V.currentProgram=ke,V.uniformsList=null,ke}function Bc(S){if(S.uniformsList===null){let U=S.currentProgram.getUniforms();S.uniformsList=Vn.seqWithValue(U.seq,S.uniforms)}return S.uniformsList}function xc(S,U){let z=ne.get(S);z.outputColorSpace=U.outputColorSpace,z.batching=U.batching,z.batchingColor=U.batchingColor,z.instancing=U.instancing,z.instancingColor=U.instancingColor,z.instancingMorph=U.instancingMorph,z.skinning=U.skinning,z.morphTargets=U.morphTargets,z.morphNormals=U.morphNormals,z.morphColors=U.morphColors,z.morphTargetsCount=U.morphTargetsCount,z.numClippingPlanes=U.numClippingPlanes,z.numIntersection=U.numClipIntersection,z.vertexAlphas=U.vertexAlphas,z.vertexTangents=U.vertexTangents,z.toneMapping=U.toneMapping}function Wl(S,U,z,V,N){U.isScene!==!0&&(U=Be),fe.resetTextureUnits();let re=U.fog,be=V.isMeshStandardMaterial?U.environment:null,Se=_===null?I.outputColorSpace:_.isXRRenderTarget===!0?_.texture.colorSpace:Ji,xe=(V.isMeshStandardMaterial?Le:Oe).get(V.envMap||be),Ne=V.vertexColors===!0&&!!z.attributes.color&&z.attributes.color.itemSize===4,ke=!!z.attributes.tangent&&(!!V.normalMap||V.anisotropy>0),Re=!!z.morphAttributes.position,Ye=!!z.morphAttributes.normal,it=!!z.morphAttributes.color,dt=Mi;V.toneMapped&&(_===null||_.isXRRenderTarget===!0)&&(dt=I.toneMapping);let rt=z.morphAttributes.position||z.morphAttributes.normal||z.morphAttributes.color,nt=rt!==void 0?rt.length:0,Fe=ne.get(V),ot=d.state.lights;if(Ce===!0&&(j===!0||S!==B)){let Mt=S===B&&V.id===M;he.setState(V,S,Mt)}let Ze=!1;V.version===Fe.__version?(Fe.needsLights&&Fe.lightsStateVersion!==ot.state.version||Fe.outputColorSpace!==Se||N.isBatchedMesh&&Fe.batching===!1||!N.isBatchedMesh&&Fe.batching===!0||N.isBatchedMesh&&Fe.batchingColor===!0&&N.colorTexture===null||N.isBatchedMesh&&Fe.batchingColor===!1&&N.colorTexture!==null||N.isInstancedMesh&&Fe.instancing===!1||!N.isInstancedMesh&&Fe.instancing===!0||N.isSkinnedMesh&&Fe.skinning===!1||!N.isSkinnedMesh&&Fe.skinning===!0||N.isInstancedMesh&&Fe.instancingColor===!0&&N.instanceColor===null||N.isInstancedMesh&&Fe.instancingColor===!1&&N.instanceColor!==null||N.isInstancedMesh&&Fe.instancingMorph===!0&&N.morphTexture===null||N.isInstancedMesh&&Fe.instancingMorph===!1&&N.morphTexture!==null||Fe.envMap!==xe||V.fog===!0&&Fe.fog!==re||Fe.numClippingPlanes!==void 0&&(Fe.numClippingPlanes!==he.numPlanes||Fe.numIntersection!==he.numIntersection)||Fe.vertexAlphas!==Ne||Fe.vertexTangents!==ke||Fe.morphTargets!==Re||Fe.morphNormals!==Ye||Fe.morphColors!==it||Fe.toneMapping!==dt||Fe.morphTargetsCount!==nt)&&(Ze=!0):(Ze=!0,Fe.__version=V.version);let Rt=Fe.currentProgram;Ze===!0&&(Rt=Wa(V,U,N));let cn=!1,Ft=!1,jn=!1,ct=Rt.getUniforms(),Ot=Fe.uniforms;if(Y.useProgram(Rt.program)&&(cn=!0,Ft=!0,jn=!0),V.id!==M&&(M=V.id,Ft=!0),cn||B!==S){Y.buffers.depth.getReversed()&&S.reversedDepth!==!0&&(S._reversedDepth=!0,S.updateProjectionMatrix()),ct.setValue(Q,"projectionMatrix",S.projectionMatrix),ct.setValue(Q,"viewMatrix",S.matrixWorldInverse);let _t=ct.map.cameraPosition;_t!==void 0&&_t.setValue(Q,ge.setFromMatrixPosition(S.matrixWorld)),X.logarithmicDepthBuffer&&ct.setValue(Q,"logDepthBufFC",2/(Math.log(S.far+1)/Math.LN2)),(V.isMeshPhongMaterial||V.isMeshToonMaterial||V.isMeshLambertMaterial||V.isMeshBasicMaterial||V.isMeshStandardMaterial||V.isShaderMaterial)&&ct.setValue(Q,"isOrthographic",S.isOrthographicCamera===!0),B!==S&&(B=S,Ft=!0,jn=!0)}if(N.isSkinnedMesh){ct.setOptional(Q,N,"bindMatrix"),ct.setOptional(Q,N,"bindMatrixInverse");let Mt=N.skeleton;Mt&&(Mt.boneTexture===null&&Mt.computeBoneTexture(),ct.setValue(Q,"boneTexture",Mt.boneTexture,fe))}N.isBatchedMesh&&(ct.setOptional(Q,N,"batchingTexture"),ct.setValue(Q,"batchingTexture",N._matricesTexture,fe),ct.setOptional(Q,N,"batchingIdTexture"),ct.setValue(Q,"batchingIdTexture",N._indirectTexture,fe),ct.setOptional(Q,N,"batchingColorTexture"),N._colorsTexture!==null&&ct.setValue(Q,"batchingColorTexture",N._colorsTexture,fe));let Gt=z.morphAttributes;if((Gt.position!==void 0||Gt.normal!==void 0||Gt.color!==void 0)&&ae.update(N,z,Rt),(Ft||Fe.receiveShadow!==N.receiveShadow)&&(Fe.receiveShadow=N.receiveShadow,ct.setValue(Q,"receiveShadow",N.receiveShadow)),V.isMeshGouraudMaterial&&V.envMap!==null&&(Ot.envMap.value=xe,Ot.flipEnvMap.value=xe.isCubeTexture&&xe.isRenderTargetTexture===!1?-1:1),V.isMeshStandardMaterial&&V.envMap===null&&U.environment!==null&&(Ot.envMapIntensity.value=U.environmentIntensity),Ft&&(ct.setValue(Q,"toneMappingExposure",I.toneMappingExposure),Fe.needsLights&&Kl(Ot,jn),re&&V.fog===!0&&te.refreshFogUniforms(Ot,re),te.refreshMaterialUniforms(Ot,V,H,K,d.state.transmissionRenderTarget[S.id]),Vn.upload(Q,Bc(Fe),Ot,fe)),V.isShaderMaterial&&V.uniformsNeedUpdate===!0&&(Vn.upload(Q,Bc(Fe),Ot,fe),V.uniformsNeedUpdate=!1),V.isSpriteMaterial&&ct.setValue(Q,"center",N.center),ct.setValue(Q,"modelViewMatrix",N.modelViewMatrix),ct.setValue(Q,"normalMatrix",N.normalMatrix),ct.setValue(Q,"modelMatrix",N.matrixWorld),V.isShaderMaterial||V.isRawShaderMaterial){let Mt=V.uniformsGroups;for(let _t=0,uA=Mt.length;_t<uA;_t++){let Oi=Mt[_t];qe.update(Oi,Rt),qe.bind(Oi,Rt)}}return Rt}function Kl(S,U){S.ambientLightColor.needsUpdate=U,S.lightProbe.needsUpdate=U,S.directionalLights.needsUpdate=U,S.directionalLightShadows.needsUpdate=U,S.pointLights.needsUpdate=U,S.pointLightShadows.needsUpdate=U,S.spotLights.needsUpdate=U,S.spotLightShadows.needsUpdate=U,S.rectAreaLights.needsUpdate=U,S.hemisphereLights.needsUpdate=U}function Jl(S){return S.isMeshLambertMaterial||S.isMeshToonMaterial||S.isMeshPhongMaterial||S.isMeshStandardMaterial||S.isShadowMaterial||S.isShaderMaterial&&S.lights===!0}this.getActiveCubeFace=function(){return x},this.getActiveMipmapLevel=function(){return v},this.getRenderTarget=function(){return _},this.setRenderTargetTextures=function(S,U,z){let V=ne.get(S);V.__autoAllocateDepthBuffer=S.resolveDepthBuffer===!1,V.__autoAllocateDepthBuffer===!1&&(V.__useRenderToTexture=!1),ne.get(S.texture).__webglTexture=U,ne.get(S.depthTexture).__webglTexture=V.__autoAllocateDepthBuffer?void 0:z,V.__hasExternalTextures=!0},this.setRenderTargetFramebuffer=function(S,U){let z=ne.get(S);z.__webglFramebuffer=U,z.__useDefaultFramebuffer=U===void 0};let Yl=Q.createFramebuffer();this.setRenderTarget=function(S,U=0,z=0){_=S,x=U,v=z;let V=!0,N=null,re=!1,be=!1;if(S){let xe=ne.get(S);if(xe.__useDefaultFramebuffer!==void 0)Y.bindFramebuffer(Q.FRAMEBUFFER,null),V=!1;else if(xe.__webglFramebuffer===void 0)fe.setupRenderTarget(S);else if(xe.__hasExternalTextures)fe.rebindTextures(S,ne.get(S.texture).__webglTexture,ne.get(S.depthTexture).__webglTexture);else if(S.depthBuffer){let Re=S.depthTexture;if(xe.__boundDepthTexture!==Re){if(Re!==null&&ne.has(Re)&&(S.width!==Re.image.width||S.height!==Re.image.height))throw new Error("WebGLRenderTarget: Attached DepthTexture is initialized to the incorrect size.");fe.setupDepthRenderbuffer(S)}}let Ne=S.texture;(Ne.isData3DTexture||Ne.isDataArrayTexture||Ne.isCompressedArrayTexture)&&(be=!0);let ke=ne.get(S).__webglFramebuffer;S.isWebGLCubeRenderTarget?(Array.isArray(ke[U])?N=ke[U][z]:N=ke[U],re=!0):S.samples>0&&fe.useMultisampledRTT(S)===!1?N=ne.get(S).__webglMultisampledFramebuffer:Array.isArray(ke)?N=ke[z]:N=ke,D.copy(S.viewport),R.copy(S.scissor),P=S.scissorTest}else D.copy(le).multiplyScalar(H).floor(),R.copy(Ee).multiplyScalar(H).floor(),P=Ue;if(z!==0&&(N=Yl),Y.bindFramebuffer(Q.FRAMEBUFFER,N)&&V&&Y.drawBuffers(S,N),Y.viewport(D),Y.scissor(R),Y.setScissorTest(P),re){let xe=ne.get(S.texture);Q.framebufferTexture2D(Q.FRAMEBUFFER,Q.COLOR_ATTACHMENT0,Q.TEXTURE_CUBE_MAP_POSITIVE_X+U,xe.__webglTexture,z)}else if(be){let xe=U;for(let Ne=0;Ne<S.textures.length;Ne++){let ke=ne.get(S.textures[Ne]);Q.framebufferTextureLayer(Q.FRAMEBUFFER,Q.COLOR_ATTACHMENT0+Ne,ke.__webglTexture,z,xe)}}else if(S!==null&&z!==0){let xe=ne.get(S.texture);Q.framebufferTexture2D(Q.FRAMEBUFFER,Q.COLOR_ATTACHMENT0,Q.TEXTURE_2D,xe.__webglTexture,z)}M=-1},this.readRenderTargetPixels=function(S,U,z,V,N,re,be,Se=0){if(!(S&&S.isWebGLRenderTarget)){console.error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");return}let xe=ne.get(S).__webglFramebuffer;if(S.isWebGLCubeRenderTarget&&be!==void 0&&(xe=xe[be]),xe){Y.bindFramebuffer(Q.FRAMEBUFFER,xe);try{let Ne=S.textures[Se],ke=Ne.format,Re=Ne.type;if(!X.textureFormatReadable(ke)){console.error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not in RGBA or implementation defined format.");return}if(!X.textureTypeReadable(Re)){console.error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not in UnsignedByteType or implementation defined type.");return}U>=0&&U<=S.width-V&&z>=0&&z<=S.height-N&&(S.textures.length>1&&Q.readBuffer(Q.COLOR_ATTACHMENT0+Se),Q.readPixels(U,z,V,N,Te.convert(ke),Te.convert(Re),re))}finally{let Ne=_!==null?ne.get(_).__webglFramebuffer:null;Y.bindFramebuffer(Q.FRAMEBUFFER,Ne)}}},this.readRenderTargetPixelsAsync=async function(S,U,z,V,N,re,be,Se=0){if(!(S&&S.isWebGLRenderTarget))throw new Error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");let xe=ne.get(S).__webglFramebuffer;if(S.isWebGLCubeRenderTarget&&be!==void 0&&(xe=xe[be]),xe)if(U>=0&&U<=S.width-V&&z>=0&&z<=S.height-N){Y.bindFramebuffer(Q.FRAMEBUFFER,xe);let Ne=S.textures[Se],ke=Ne.format,Re=Ne.type;if(!X.textureFormatReadable(ke))throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in RGBA or implementation defined format.");if(!X.textureTypeReadable(Re))throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in UnsignedByteType or implementation defined type.");let Ye=Q.createBuffer();Q.bindBuffer(Q.PIXEL_PACK_BUFFER,Ye),Q.bufferData(Q.PIXEL_PACK_BUFFER,re.byteLength,Q.STREAM_READ),S.textures.length>1&&Q.readBuffer(Q.COLOR_ATTACHMENT0+Se),Q.readPixels(U,z,V,N,Te.convert(ke),Te.convert(Re),0);let it=_!==null?ne.get(_).__webglFramebuffer:null;Y.bindFramebuffer(Q.FRAMEBUFFER,it);let dt=Q.fenceSync(Q.SYNC_GPU_COMMANDS_COMPLETE,0);return Q.flush(),await Jh(Q,dt,4),Q.bindBuffer(Q.PIXEL_PACK_BUFFER,Ye),Q.getBufferSubData(Q.PIXEL_PACK_BUFFER,0,re),Q.deleteBuffer(Ye),Q.deleteSync(dt),re}else throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: requested read bounds are out of range.")},this.copyFramebufferToTexture=function(S,U=null,z=0){let V=Math.pow(2,-z),N=Math.floor(S.image.width*V),re=Math.floor(S.image.height*V),be=U!==null?U.x:0,Se=U!==null?U.y:0;fe.setTexture2D(S,0),Q.copyTexSubImage2D(Q.TEXTURE_2D,z,0,0,be,Se,N,re),Y.unbindTexture()};let Xl=Q.createFramebuffer(),Zl=Q.createFramebuffer();this.copyTextureToTexture=function(S,U,z=null,V=null,N=0,re=null){re===null&&(N!==0?(Dn("WebGLRenderer: copyTextureToTexture function signature has changed to support src and dst mipmap levels."),re=N,N=0):re=0);let be,Se,xe,Ne,ke,Re,Ye,it,dt,rt=S.isCompressedTexture?S.mipmaps[re]:S.image;if(z!==null)be=z.max.x-z.min.x,Se=z.max.y-z.min.y,xe=z.isBox3?z.max.z-z.min.z:1,Ne=z.min.x,ke=z.min.y,Re=z.isBox3?z.min.z:0;else{let Gt=Math.pow(2,-N);be=Math.floor(rt.width*Gt),Se=Math.floor(rt.height*Gt),S.isDataArrayTexture?xe=rt.depth:S.isData3DTexture?xe=Math.floor(rt.depth*Gt):xe=1,Ne=0,ke=0,Re=0}V!==null?(Ye=V.x,it=V.y,dt=V.z):(Ye=0,it=0,dt=0);let nt=Te.convert(U.format),Fe=Te.convert(U.type),ot;U.isData3DTexture?(fe.setTexture3D(U,0),ot=Q.TEXTURE_3D):U.isDataArrayTexture||U.isCompressedArrayTexture?(fe.setTexture2DArray(U,0),ot=Q.TEXTURE_2D_ARRAY):(fe.setTexture2D(U,0),ot=Q.TEXTURE_2D),Q.pixelStorei(Q.UNPACK_FLIP_Y_WEBGL,U.flipY),Q.pixelStorei(Q.UNPACK_PREMULTIPLY_ALPHA_WEBGL,U.premultiplyAlpha),Q.pixelStorei(Q.UNPACK_ALIGNMENT,U.unpackAlignment);let Ze=Q.getParameter(Q.UNPACK_ROW_LENGTH),Rt=Q.getParameter(Q.UNPACK_IMAGE_HEIGHT),cn=Q.getParameter(Q.UNPACK_SKIP_PIXELS),Ft=Q.getParameter(Q.UNPACK_SKIP_ROWS),jn=Q.getParameter(Q.UNPACK_SKIP_IMAGES);Q.pixelStorei(Q.UNPACK_ROW_LENGTH,rt.width),Q.pixelStorei(Q.UNPACK_IMAGE_HEIGHT,rt.height),Q.pixelStorei(Q.UNPACK_SKIP_PIXELS,Ne),Q.pixelStorei(Q.UNPACK_SKIP_ROWS,ke),Q.pixelStorei(Q.UNPACK_SKIP_IMAGES,Re);let ct=S.isDataArrayTexture||S.isData3DTexture,Ot=U.isDataArrayTexture||U.isData3DTexture;if(S.isDepthTexture){let Gt=ne.get(S),Mt=ne.get(U),_t=ne.get(Gt.__renderTarget),uA=ne.get(Mt.__renderTarget);Y.bindFramebuffer(Q.READ_FRAMEBUFFER,_t.__webglFramebuffer),Y.bindFramebuffer(Q.DRAW_FRAMEBUFFER,uA.__webglFramebuffer);for(let Oi=0;Oi<xe;Oi++)ct&&(Q.framebufferTextureLayer(Q.READ_FRAMEBUFFER,Q.COLOR_ATTACHMENT0,ne.get(S).__webglTexture,N,Re+Oi),Q.framebufferTextureLayer(Q.DRAW_FRAMEBUFFER,Q.COLOR_ATTACHMENT0,ne.get(U).__webglTexture,re,dt+Oi)),Q.blitFramebuffer(Ne,ke,be,Se,Ye,it,be,Se,Q.DEPTH_BUFFER_BIT,Q.NEAREST);Y.bindFramebuffer(Q.READ_FRAMEBUFFER,null),Y.bindFramebuffer(Q.DRAW_FRAMEBUFFER,null)}else if(N!==0||S.isRenderTargetTexture||ne.has(S)){let Gt=ne.get(S),Mt=ne.get(U);Y.bindFramebuffer(Q.READ_FRAMEBUFFER,Xl),Y.bindFramebuffer(Q.DRAW_FRAMEBUFFER,Zl);for(let _t=0;_t<xe;_t++)ct?Q.framebufferTextureLayer(Q.READ_FRAMEBUFFER,Q.COLOR_ATTACHMENT0,Gt.__webglTexture,N,Re+_t):Q.framebufferTexture2D(Q.READ_FRAMEBUFFER,Q.COLOR_ATTACHMENT0,Q.TEXTURE_2D,Gt.__webglTexture,N),Ot?Q.framebufferTextureLayer(Q.DRAW_FRAMEBUFFER,Q.COLOR_ATTACHMENT0,Mt.__webglTexture,re,dt+_t):Q.framebufferTexture2D(Q.DRAW_FRAMEBUFFER,Q.COLOR_ATTACHMENT0,Q.TEXTURE_2D,Mt.__webglTexture,re),N!==0?Q.blitFramebuffer(Ne,ke,be,Se,Ye,it,be,Se,Q.COLOR_BUFFER_BIT,Q.NEAREST):Ot?Q.copyTexSubImage3D(ot,re,Ye,it,dt+_t,Ne,ke,be,Se):Q.copyTexSubImage2D(ot,re,Ye,it,Ne,ke,be,Se);Y.bindFramebuffer(Q.READ_FRAMEBUFFER,null),Y.bindFramebuffer(Q.DRAW_FRAMEBUFFER,null)}else Ot?S.isDataTexture||S.isData3DTexture?Q.texSubImage3D(ot,re,Ye,it,dt,be,Se,xe,nt,Fe,rt.data):U.isCompressedArrayTexture?Q.compressedTexSubImage3D(ot,re,Ye,it,dt,be,Se,xe,nt,rt.data):Q.texSubImage3D(ot,re,Ye,it,dt,be,Se,xe,nt,Fe,rt):S.isDataTexture?Q.texSubImage2D(Q.TEXTURE_2D,re,Ye,it,be,Se,nt,Fe,rt.data):S.isCompressedTexture?Q.compressedTexSubImage2D(Q.TEXTURE_2D,re,Ye,it,rt.width,rt.height,nt,rt.data):Q.texSubImage2D(Q.TEXTURE_2D,re,Ye,it,be,Se,nt,Fe,rt);Q.pixelStorei(Q.UNPACK_ROW_LENGTH,Ze),Q.pixelStorei(Q.UNPACK_IMAGE_HEIGHT,Rt),Q.pixelStorei(Q.UNPACK_SKIP_PIXELS,cn),Q.pixelStorei(Q.UNPACK_SKIP_ROWS,Ft),Q.pixelStorei(Q.UNPACK_SKIP_IMAGES,jn),re===0&&U.generateMipmaps&&Q.generateMipmap(ot),Y.unbindTexture()},this.initRenderTarget=function(S){ne.get(S).__webglFramebuffer===void 0&&fe.setupRenderTarget(S)},this.initTexture=function(S){S.isCubeTexture?fe.setTextureCube(S,0):S.isData3DTexture?fe.setTexture3D(S,0):S.isDataArrayTexture||S.isCompressedArrayTexture?fe.setTexture2DArray(S,0):fe.setTexture2D(S,0),Y.unbindTexture()},this.resetState=function(){x=0,v=0,_=null,Y.reset(),me.reset()},typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}get coordinateSystem(){return Xt}get outputColorSpace(){return this._outputColorSpace}set outputColorSpace(e){this._outputColorSpace=e;let t=this.getContext();t.drawingBufferColorSpace=Xe._getDrawingBufferColorSpace(e),t.unpackColorSpace=Xe._getUnpackColorSpace()}};var Rl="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IAUgAyIFKwMAIiA5AwAgBCAeICBkaiEEIANBCGoiAyAHRw0ACyADQQhrBSAFCyAGIARBA3RqIgMpAwA3AwAgAyAfOQMAIAQgHiAfZGoiAyABTw0CIAApAwAhJCAAIAAgA0EDdGoiBSkDADcDACAFICQ3AwAgAiADRg0DIAJBACADQQFqIgUgAiADSSIGGyIHayECIAAgB0EDdGohACADIAEgBWsgBhsiAUERTw0ACwsgAUEBTQ0BIABBCGohAwJAIAFBAXEEQCADIQUgACEDDAELIAArAwgiHiAAKwMAIh9jBEAgAEEIaiAfOQMAIAAgHjkDAAsgAEEQaiEFCyABQQJGDQEgACABQQN0aiEHIAVBCGohBgNAIAUrAwAiHyADKwMAIh5jBEAgBSEBAn8DQCABIB45AwAgACAAIANGDQEaIAMiAUEIayICIQMgHyACKwMAIh5jDQALIAJBCGoLIB85AwALIAUrAwgiHyAFKwMAIh5jBEAgBiEBA0ACQCABIB45AwAgACABQQhrIgNGBEAgACEDDAELIAFBEGshAiADIQEgHyACKwMAIh5jDQELCyADIB85AwALIAVBCGohAyAGQRBqIQYgByAFQRBqIgVHDQALDAELAAsPCwALfwICfwN8IANBCE8EQCAAIAAgA0EDdiIDQQV0IgRqIAAgA0E4bCIFaiADEAEhACABIAEgBGogASAFaiADEAEhASACIAIgBGogAiAFaiADEAEhAgsgACACIAEgACsDACIGIAErAwAiB2MiACAHIAIrAwAiCGNzGyAAIAYgCGNzGwu5AwEMfyABKAIAIgIEQCAAKAIMIQogACgCCCEDIAAoAgQhByAAKAIAIQsDQAJ/AkAgBygCACIIBEAgCSALKAIAaigCACIFIAUgCG4iDCAIbGsiBkUNASAFQQFrIgQgAygCACgCAGoiAC0AAA0BIABBAToAACADKAIEKAIAIAJBAnRqIAQ2AgAgASACQQFqIgI2AgAgBygCAAwCCwALIAgLIQACQAJAIAAgBkEBaksEQCAFQQFqIgYgAygCACgCAGoiAC0AAEUNAQsgAiEEDAELIABBAToAACABIAJBAWoiBDYCACADKAIEKAIAIAJBAnRqIAY2AgALAkACQCAFIAhJDQAgBSAHKAIAayICIAMoAgAoAgBqIgAtAAANACAAQQE6AAAgASAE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fHEhACAJ/REhHSACQQRJIQEDQEEAIQoCQCABRQRA/QwAAAAAAQAAAAIAAAADAAAAIRsgACEKA0AgG0EC/asBIB39rgEiHP0bAEGAgID8ezYCACAc/RsBQYCAgPx7NgIAIBz9GwJBgICA/Hs2AgAgHP0bA0GAgID8ezYCACAb/QwEAAAABAAAAAQAAAAEAAAA/a4BIRsgCkEEayIKDQALIAAiCiACRg0BCyACIAprIQsgCSAKQQJ0aiEKA0AgCkGAgID8ezYCACAKQQRqIQogC0EBayILDQALCyAMQQFqIgwgBEcNAAsLC8YhBCN8I38gewF9IwBBwAJrIi8kAAJAIAlFDQAgAUHwA2orAwAhHSABQegDaisDACEeIAFB4ANqKwMAIR8gAUHYA2orAwAhICABQdADaisDACEhIAFByANqKwMAISIgAUHAA2orAwAhESABQbgDaisDACEZIAFBmANqKwMAIRQgAUHwAGorAwAhIyABQegAaisDACEkIAFB4ABqKwMAISUgAUHQAGorAwAhJiABQcgAaisDACEnIAFBQGsrAwAhKCABQTBqKwMAISkgAUEoaisDACEqIAFBIGorAwAhKyABQZADaisDACIL/RQiVf0MAAAAAAAAAAAAAAAAAADwP/3yASJeIAv9IgEhWyACQQRqIUQgAkEEayFFIAFBgANqKwMAIgv8AyIyQQFrIUIgB0EgayFGIABBgJACaiE5IAIgMkECdCJHayFIIFX9DAAAAAAAAABAAAAAAAAACED98gEhWCBV/QwAAAAAAAAYQAAAAAAAABxA/fIBIVkgVf0MAAAAAAAAEEAAAAAAAAAUQP3yASFaIAFBiANqKwMAIhD8A0EBayAybCFJIAFBCGr9CgMAIVUgAUEQav0KAwAhViAQtv0TIVwgAUHoAmorAwC2/RMhXyABQeACaisDALb9EyFgIAFBqAJqKwMAtv0TIWEgAUGgAmorAwC2/RMhYiABQYgCaisDALb9EyFjIAFBgAJqKwMAtv0TIWQgAUHIAWorAwC2/RMhZSABQcABaisDALb9EyFmIAFBqAFqKwMAtv0TIWcgAUGgAWorAwC2/RMhaCABQYgBaisDALb9EyFpIAFBgAFqKwMAtv0TIWogAUGgA2orAwAiECABQagDaisDACIVIBAgAUGwA2orAwAiFqKlIBUgFiAWYSJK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AEEBaiEAIAEgBGoqAgAiEkMAAAAAWw0ACyABIANqIgEqAgAiE0MAAAAAXkUNASASuyAFIBO7omNFDQEgASASOAIAIAJBAWohAgwBCwsgAguKJgQjfwp9BHsJfCMAQbAEayIBJAAgAEEYaisDACAAQSBqKwMAIABBKGorAwAhNCAAQTBqKwMAITUgAEE4aisDACE2IABBQGsrAwAhNyAAQRBqKwMAITggAEEIaisDACE5IAArAwAhOiABQYACakEAQYAC/AsAIAFBAEGAAvwLAPwDIRj8AyEVIDj8AyIOIDn8AyIGbCIRIDr8AyIcbCIDBEAgGCEEIBUhAgNAAkAgAioCACIkQwAAAABdDQACfyAELQAAIgdBA3FBA0cEQCAHQQ9xQQRHDQIgAUGAAmoMAQsgAQtBPyAkQwAAgD6U/AEiDyAPQT9PG0ECdGoiByAHKAIAQQFqNgIACyAEQQFqIQQgAkEEaiECIANBAWsiAw0ACyABKALEASABKALAASABKAK8ASABKAK4ASABKAK0ASABKAKwASABKAKsASABKAKoASABKAKkASABKAKgASABKAKcASABKAKYASABKAKUASABKAKQASABKAKMASABKAKIASABKAKEASABKAKAASABKAJ8IAEoAnggASgCdCABKAJwIAEoAmwgASgCaCABKAJkIAEoAmAgASgCXCABKAJYIAEoAlQgASgCUCABKAJMIAEoAkggASgCRCABKAJAIAEoAjwgASgCOCABKAI0IAEoAjAgASgCLCABKAIoIAEoAiQgASgCICABKAIcIAEoAhggASgCFCABKAIQIAEoAgwgASgCCCABKAIEIAEoAgBqampqampqampqampqampqampqampqampqampqampqampqampqampqampqampqampqIQILAkAgASgC/AEgASgC+AEgASgC9AEgASgC8AEgASgC7AEgASgC6AEgASgC5AEgASgC4AEgASgC3AEgASgC2AEgASgC1AEgASgC0AEgASgCzAEgASgCyAEgAmpqampqampqampqampqIgRFDQAgASgC/AMgASgC+AMgASgC9AMgASgC8AMgASgC7AMgASgC6AMgASgC5AMgASgC4AMgASgC3AMgASgC2AMgASgC1AMgASgC0AMgASgCzAMgASgCyAMgASgCxAMgASgCwAMgASgCvAMgASgCuAMgASgCtAMgASgCsAMgASgCrAMgASgCqAMgASgCpAMgASgCoAMgASgCnAMgASgCmAMgASgClAMgASgCkAMgASgCjAMgASgCiAMgASgChAMgASgCgAMgASgC/AIgASgC+AIgASgC9AIgASgC8AIgASgC7AIgASgC6AIgASgC5AIgASgC4AIgASgC3AIgASgC2AIgASgC1AIgASgC0AIgASgCzAIgASgCyAIgASgCxAIgASgCwAIgASgCvAIgASgCuAIgASgCtAIgASgCsAIgASgCrAIgASgCqAIgASgCpAIgASgCoAIgASgCnAIgASgCmAIgASgClAIgASgCkAIgASgCjAIgASgCiAIgASgChAIgASgCgAJqampqampqampqampqampqampqampqampqampqampqampqampqampqampqampqampqampqampqampqampqamoiAkUNACACuP0UIS4gBLj9FCEwQQAhAyABIQIgAUGAAmohBAJAA0AgMCAE/QACACIv/f8B/fIBIC4gAv0AAgAiMf3/Af3yAf1LIDAgLyAu/Q0ICQoLDA0ODwABAgMAAQID/f8B/fIBIC4gMSAu/Q0ICQoLDA0ODwABAgMAAQID/f8B/fIB/Uv9DQABAgMICQoLEBESExgZGhsiL0Ef/asBQR/9rAH9Uw0BIARBEGohBCACQRBqIQIgA0EEaiIDQcAARw0AC0GAAiEJDAELIAP9DAQAAAADAAAAAgAAAAEAAAD9DAAAAAAAAAAAAAAAAAAAAAAgL0Ef/asBQR/9rAH9UiIuIC4gLv0NCAkKCwwNDg8AAQIDAAECA/25ASIuIC79GwH9Ef25Af0bAGtBAnRBEGohCQsgAEHIAGogCbg5AwACQAJAIBwEQCA3/AMhHyA2/AMhCyA1/AMhDyAJsyEpIBFBfnEhICARQQFxISEgFSAGQQJ0IhZrIRkgEUECdCEXIBUgFmohGiAOQQFrIAZsIR0gGCETIDT8AyIiIRsDQAJAAkACQAJAAkAgDgRAIAYNAUEAIQIMAwsgBkUNBAwBC0EAIQkgGyENIA8hCCAZIQcgFSEAIBohDANAIAlBAWsgCUEBaiEJIA5JIRJBACECQQAhBANAQajWufMEIQMgAUGo1rnzBDYCoAQgAf0MKGtuTihrbk4oa25OKGtuTv0LBJAEIAH9DChrbk4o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IgUpAwA3AwAgBSABIgUrAwAiKjkDACAEICggKmRqIQQgAUEIaiIBIAlHDQALIAFBCGsFIAULIAAgBEEDdGoiACkDADcDACAAICk5AwAgBCAoIClkaiIAIAZJDQELAAsgAykDACEwIAMgAyAAQQN0aiIBKQMANwMAIAEgMDcDACAAIAdPBEAgACIGIAdLDQEMBAsgAUEIaiEDIAcgAEF/cyIAaiEHIAAgBmohBiABIQgLIApBAWshCiAGQRFPDQALIAZBAU0NASADQQhqIQECQCAGQQFxBEAgASEAIAMhAQwBCyADKwMIIiggAysDACIpYwRAAn8gA0EIaiApOQMAIAMMAAsgKDkDAAsgA0EQaiEACyAGQQJGDQEgAyAGQQN0aiEFIABBCGohCANAIAArAwAiKSABKwMAIihjBEAgACEEAn8DQCAEICg5AwAgAyABIANGDQEaICkgASIEQQhrIgErAwAiKGMNAAsgAUEIagsgKTkDAAsgACsDCCIpIAArAwAiKGMEQCAIIQEDQAJAIAEgKDkDACADIAFBCGsiBEYEQCADIQQMAQsgAUEQayEGIAQhASApIAYrAwAiKGMNAQsLIAQgKTkDAAsgAEEIaiEBIAhBEGohCCAAQRBqIgAgBUcNAAsMAQsgBkH/////AWoiBEEDcSEAIAIrAwAhKEEAIQcCQAJAIARB/////wFxQQFrQQNJBEBBACEFDAELIAJBIGohAUEAIQVBACAEQfz///8BcWshA0ECIQQDQCABKwMAIikgAUEIaysDACIqIAFBEGsrAwAiKyABQRhrKwMAIiwgKCAoICxjIggbIiggKCArYyIKGyIoICggKmMiCRsiKCAoICljIgsbISggBEECaiIHIARBAWogBCAEQQFrIAUgCBsgChsgCRsgCxshBSABQSBqIQEgAyAEQQRqIgRqQQJHDQALIABFDQELIAdBAWohASAHQQN0IAJqQQhqIQQDQCAEKwMAIikgKCAoICljIgMbISggASAFIAMbIQUgAUEBaiEBIARBCGohBCAAQQFrIgANAAsLIAUgBk8NAiACIAVBA3RqIgApAwAhMCAAIAIgDEEDdGoiACkDADcDACAAIDA3AwALIAIgDEEDdGorAwALOQMADwsAC4oWBR18In8BfgJ7AX0CQAJAIAEgAiAAKwMA/AMiICACICBJGyIwTw0AIABBGGorAwAhBiAAQegAaisDAPwDITUgAEHgAGorAwD8AyE2IABB2ABqKwMA/AMhMSAAQdAAaisDAPwDITcgAEHIAGorAwD8AyE4IABBOGorAwD8AyE5IABBMGorAwD8AyE6IABBKGorAwD8AyEsIABByAFqITsgAEFAaysDAPwDIiRBBGohMiAkQQRrIS0gAEEIaisDAPwDIiNBAWshPCAgICNrIT0gI0ECayE+ICAgI0EBdCIuayE/IABBIGorAwAiBCAEoCETA0AgASIhQQFqIQECQAJAICFBAnQiJSA5aiJAKgIAuyIJRDMzMzMzM9M/ZkUNACAGIAlmRQ0AAkAgLEUEQEEAISBBACEnQQAhKEEAISZBACEADAELICUgNWoqAgC7IQwgJSA2aioCALshDSAlIDpqKgIAuyEOQQAhAkEAIShBACEgQQAhJkEAIScCQANAIDsgAkHAAmxqIQAgICEiA0AgIiEgIAIiIkEBaiECAn8CQEQAAAAAAADwPyAAQTBqKwMAIABBMGsrAwAgDqIgAEEQaysDACANoqAgAEEQaisDACAMoqCgoyIEIABBKGorAwAgAEE4aysDACAOoiAAQRhrKwMAIA2ioCAAQQhqKwMAIAyioKCiIgVEMzMzMzMz079mDQAgAEGYAWorAwAiCiAAQYgBaisDACIUIABB6ABqKwMAIhVEAAAAAAAA8D8gAEE4aisDACIWIABByAFqKwMAIgMgBCAAQRhqKwMAIABByABrIjMrAwAgDqIgAEEoaysDACANoqAgAEEIaysDACAMoqCgoqIiEaIgBCAAQSBqKwMAIABBQGorAwAgDqIgAEEgaysDACANoqAgACsDACAMoqCgoiADoiISIABByABqKwMAIheioCAFIAOiIgOjoSAAQdgAaisDACIYoUQAAAAAAADgP6IiBaIgAEH4AGorAwAiGSAAQeAAaisDACIaIBEgAEFAaysDACIboiASIABB0ABqKwMAIhyioCADo0QAAAAAAADwP6CgRAAAAAAAAOA/oiIHoqCgoiIEIApjRQ0AIAREAAAAAAAAAABmRQ0AIABBoAFqKwMAIgggAEGQAWorAwAiHSAFIABB8ABqKwMAIh6iIAcgAEGAAWorAwAiH6KgoKIiBUQAAAAAAAAAAGZFDQAgBSAIY0UNACAEnCAKIAWcoqD8AiIpQQBIDQAgAEGoAWorAwD8AyIvIClBAnRqIioqAgC7IgREMzMzMzMz0z9mRQ0AIAQgBmVFDQACQAJAAkACQCADIASgIgcgEyAERLgehetRuJ4/oqUiBWRFBEAgB5kiCyAFY0UEQCApIAr8AyIrIAj8A0EBa2xPDQMgKSArSQ0DIAcgBZpjRQ0DICtFDQIgKSArcCIiRQ0DICIgK0EBa0YNA0EAISICf0EAICpBBGsqAgC7IgdEMzMzMzMz0z9mRQ0AGkEAIAYgB2ZFDQAaQQAgAyAHoJkgA0R7FK5H4XqUv6JjRQ0AGkEBCyFBAkAgKkEEaioCALsiC0QzMzMzMzPTP2ZFDQAgBiALZkUNACADIAugmSADRHsUrkfhepS/omNFDQBBASEiCyAiIEFqISpBACEiAn9BACAvICkgK2tBAnRqKgIAuyIPRDMzMzMzM9M/ZkUNABpBACAGIA9mRQ0AGkEAIAMgD6CZIANEexSuR+F6lL+iY0UNABpBAQsgKmohKgJAIC8gKSArakECdGoqAgC7IhBEMzMzMzMz0z9mRQ0AIAYgEGZFDQAgAyAQoJkgA0R7FK5H4XqUv6JjRQ0AQQEhIgsgIiAqakEBSw0EIAcgBKGZIAVjRQ0GIAsgBKGZIAVjRQ0GIA8gBKGZIAVjRQ0GIBAgBKGZIAVjRQ0GIASaIABBwAFqKwMAIgehIAMgB6GjIgNEAAAAAAAAAABlDQYgA0QAAAAAAADwP2YNBiAIIAggHSAeIBcgM0GAAmorAwAiByADIBIgB6GioCIHoiAWIDNB+AFqKwMAIgsgAyARIAuhoqAiA6KgIASjRAAAAAAAAPA/oCAYoUQAAAAAAADgP6IiC6IgHyAaRAAAAAAAAPA/IBwgB6IgGyADoqAgBKOhoEQAAAAAAADgP6IiB6KgoKIiA2RFDQMgCiAUIBUgC6IgGSAHoqCgoiIIIApjRQ0DIAhEAAAAAAAAAABmRQ0DIANEAAAAAAAAAABmRQ0DIAicIAogA5yioPwCIgBBAEgNAyAAQQJ0IC9qKgIAuyAEoZkgBWNFDQMgKEEBaiEoDAMLICJFIAsgBER7FK5H4XqUP6JjcSAnciEnICANBEEBISAMAgsgJkEBaiEmDAELAAsgAiAsSQ0FDAYLQQEgIEUNAhoLQQIhIAwECyAgCyEiIABBwAJqIQAgAiAsSQ0ACwsgIiEgC0EAIQAgJiAockUEQEEAIShBACEmDAELQQEhAAJAICBFDQAgISAuSQRAQQAhAAwBCyAhID9PBEBBACEADAELAkAgIwRAICEgI3AiAkECSQRAQQAhAAwDCyACID5JDQFBACEADAILAAsgCUR7FK5H4XqUP6IhBAJAICQgJWoiAkEIayoCALsiA70iQkL///////////8Ag0KAgICAgICACH1C/////////+//AFYgQkIAU3INACACQQhqKgIAuyIFvSJCQv///////////wCDQoCAgICAgIAIfUKAgICAgICA8P8AVCBCQgBZcUUNACAJIAShIAP9FCJDIAX9FCJE/fQB/SEAZEUNACAEIAmgIEMgRP31Af0hAGMNAQsgISAua0ECdCAkaioCALsiA70iQkL///////////8Ag0KAgICAgICACH1C/////////+//AFYgQkIAU3IEQEEAIQAMAQsgISAuakECdCAkaioCALsiBb0iQkL///////////8Ag0KAgICAgICACH1CgICAgICAgPD/AFQgQkIAWXFFBEBBACEADAELQQAhACAJIAShIAP9FCJDIAX9FCJE/fQB/SEAZEUNACAEIAmgIEMgRP31Af0hAGMhAAsgJyAmQQFLcUUNAEEBIScgISA4akEBOgAACyAxRQ0BICEgMWotAABFDQELIAEgMEkNAQwCCwJAAkAgAA0AICBBAk8NASAoQQFLDQAgJkECSSAnckEBcQ0BC0MAAAAAIUUCQCAhICNJDQAgISA9Tw0AICNFDQQgISAjcCIARQ0AIAAgPEYNACAhICNrQQJ0IgAgLWoqAgC7IgREMzMzMzMz0z9mRQ0AIAQgBmVFDQAgACAkaioCALsiA0QzMzMzMzPTP2ZFDQAgAyAGZUUNACAAIDJqKgIAuyIFRDMzMzMzM9M/ZkUNACAFIAZlRQ0AICUgLWoqAgC7IglEMzMzMzMz0z9mRQ0AIAYgCWZFDQAgJCAlaioCALsiCkQzMzMzMzPTP2ZFDQAgBiAKZkUNACABQQJ0ICRqKgIAuyIMRDMzMzMzM9M/ZkUNACAGIAxmRQ0AICEgI2pBAnQiACAtaioCALsiDUQzMzMzMzPTP2ZFDQAgBiANZkUNACAAICRqKgIAuyIORDMzMzMzM9M/ZkUNACAGIA5mRQ0AIAAgMmoqAgC7IghEMzMzMzMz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";var eb=16384,Fl=262144,Ul=new Map;function tb(n){let e=Ul.get(n);if(e)return e;let t=atob(Rl),i=new Uint8Array(t.length);for(let a=0;a<t.length;a++)i[a]=t.charCodeAt(a);return n&&ib(i),e=new WebAssembly.Module(i),Ul.set(n,e),e}function ib(n){let e=t=>{let i=0,a=0,s;do s=n[t++],i+=(s&127)*2**a,a+=7;while(s&128);return[i,t]};for(let t=8;t<n.length;){let i=n[t],[a,s]=e(t+1);if(i===2){let[r,A]=e(s);for(let o=0;o<r;o++){let[c,h]=e(A);A=h+c;let[l,m]=e(A);A=m+l;let f=n[A++];if(f===2){if(n[A]!==1)throw new Error("kernels: unexpected memory limits "+n[A]);n[A]=3;return}if(f===0)A=e(A)[1];else if(f===1){A++;let u=n[A++];A=e(A)[1],u&1&&(A=e(A)[1])}else f===3&&(A+=2)}}t=s+a}throw new Error("kernels: no memory import")}function nb(n,e){return new WebAssembly.Instance(tb(e),{env:{memory:n}}).exports}var BC=0,xC=16384,MC=20480,SC=22528,vC=26624,wC=34816,_C=35328,DC=35352,QC=35376,TC=8192,cc,rA=0;function RC(n,e){cc=n,rA=e}var ab=()=>typeof SharedArrayBuffer=="function"&&globalThis.crossOriginIsolated!==!1,Nl=0,oA=1,Va=2,Pl=3,AA=16,sb=1,lc=2,rb=3,dc=4,fc=5,Ab=6,ob=7,cb=8,uc=9,hb=10,lb=11,db=12,hc=32,ii=class{kernels;memory;shared;threads;top;scratch=new Map;copies=new WeakMap;control=0;generation=0;onGrow;constructor(e=!0){if(this.shared=e&&!!cc&&rA>0&&ab(),this.memory=new WebAssembly.Memory({initial:32,maximum:eb,...this.shared?{shared:!0}:{}}),this.kernels=nb(this.memory,this.shared),this.top=this.kernels.__heap_base.value,this.threads=1,this.shared){this.control=this.alloc(AA*4+hc*8);for(let t=0;t<rA;t++){let i=this.alloc(Fl);cc().postMessage({memory:this.memory,control:this.control,stack:i+Fl,scratch:this.alloc(fb)})}this.threads=1+rA}}get buffer(){return this.memory.buffer}alloc(e){let t=this.top+63&-64,i=t+e,a=this.buffer.byteLength;if(i>a){let s=Math.ceil((Math.max(i,a*1.5)-a)/65536);this.memory.grow(s),this.onGrow?.()}return this.top=i,t}copy(e){let t=this.copies.get(e);return t===void 0&&(t=this.alloc(e.byteLength),new Float32Array(this.buffer,t,e.length).set(e),this.copies.set(e,t)),t}space(e,t){let i=this.scratch.get(e);if(i&&i.bytes>=t)return i.ptr;i&&(t=Math.max(t,Math.ceil(i.bytes*1.5)));let a=this.alloc(t);return this.scratch.set(e,{ptr:a,bytes:t}),a}parallel(e,t,i,a=0){if(!this.shared){for(let A=0;A<i;A++)kl(this.kernels,this.buffer,e,t,A,void 0);return}let s=new Int32Array(this.buffer,this.control,AA),r=this.generation=this.generation+1&4095;for(Atomics.store(s,oA,r<<20|1048575),new Float64Array(this.buffer,this.control+AA*4,hc).set(t),Atomics.store(s,Va,0),Atomics.store(s,Pl,a),Atomics.store(s,oA,r<<20),Atomics.store(s,Nl,r|e<<12),Atomics.notify(s,Nl),ub(this.kernels,this.memory,s,this.control,r,e,void 0);;){let A=Atomics.load(s,Va);if(A>=i)break;Atomics.wait(s,Va,A,50)}}},fb=512*5*3*5*4;function ub(n,e,t,i,a,s,r){let A=Array.from(new Float64Array(e.buffer,i+AA*4,hc)),o=A[0];for(;;){let c=Atomics.load(t,oA);if(c>>>20!==a||(c&1048575)>=o)return;Atomics.compareExchange(t,oA,c,c+1)===c&&(kl(n,e.buffer,s,A,c&1048575,r,t),Atomics.add(t,Va,1),Atomics.notify(t,Va))}}function kl(n,e,t,i,a,s,r){if(t===sb){let[,A,o,c,h,l,m,f,u,p,g,d,b]=i,E=a*b,I=Math.min(b,g-E);I>0&&n.integrate(A,o,c,h,l,m,f,u,p+20*E,I,d+E)}else if(t===lc){let[,A,o,c,h,l,m,f,u,p,g,d,b]=i;n.votes(A,o,c,h,l,m,f,u,p,g,d,a*b,(a+1)*b)}else if(t===fc){let[,A,o,c,h,l,m,f]=i;n.render_depth(A,o,c,h,l,m,a*f,Math.min(l,(a+1)*f))}else if(t===Ab){let[,A,o,c]=i;n.vis_scale(A,a,o+c*a)}else if(t===uc){let[,A,o,c,h,l,m,f]=i;n.frame_points(A,o,c,h,l,a*f,Math.min(m,(a+1)*f))}else if(t===hb){let[,A,o,c,h,l]=i;n.frame_smooth(A,o,c,h,a*l,Math.min(h,(a+1)*l))}else if(t===lb){let[,A,o,c]=i;n.frame_incidence(A,a*c,Math.min(o,(a+1)*c))}else if(t===db){let[,A,o,c,h]=i;n.align_check(A,a*c,Math.min(o,(a+1)*c),h+64*a)}else if(t===cb){let[,A,o]=i;n.snap_planes(A,a*o,(a+1)*o)}else if(t===ob){let[,A,o,c]=i;new Uint32Array(e,c+64*a,1)[0]=n.visibility(A,a*o,(a+1)*o)}else if(t===dc){let[,A,o,c,h,l]=i;n.detail_field(A,o,c,h,l,a,a+1)}else if(t===rb){let[,A,o,c,h,l,m,f,u,p,g]=i,d=o+44*a,b=new Int32Array(e,d+32,3),E=s??m,I=s!==void 0?s+512*5*3*3*4:f,C=n.mesh(A,d,b[0],b[1],b[2],c,h,l,E,I),x=new Int32Array(e,u+8*a,2);if(!r){x[0]=-1,x[1]=C;return}let v=C*4+C/3*2*4,_=Atomics.add(r,Pl,v);if(_+v>p+g){x[0]=-2,x[1]=C;return}let M=new Uint8Array(e);M.copyWithin(_,E,E+C*4),M.copyWithin(_+C*4,I,I+C/3*2*4),x[0]=_,x[1]=C}}function PC(n,e,t,i,a=1/0,s){let{width:r,height:A,rawValueToMeters:o,data:c}=t,h=i==="float32"?new Float32Array(c):new Uint16Array(c);if(h.length!==r*A||!(o>0))throw new Error("Unsupported depth format");let l=Math.min(1,Math.sqrt(a/(r*A))),m=Math.floor(r*l),f=Math.floor(A*l),u=s?.byteLength===4*m*f?new Float32Array(s):new Float32Array(m*f);if(l===1)for(let p=0;p<u.length;p++)u[p]=h[p]*o;else for(let p=0;p<f;p++){let g=Math.floor((p+.5)*A/f)*r;for(let d=0;d<m;d++)u[p*m+d]=h[g+Math.floor((d+.5)*r/m)]*o}return{time:n,width:m,height:f,depth:u,pose:Array.from(e.transform.matrix),projection:Array.from(e.projectionMatrix),uv:Array.from(t.normDepthBufferFromNormView.matrix)}}function gb(n,e=!1){return n&&Number.isFinite(n.time)&&Number.isInteger(n.width)&&Number.isInteger(n.height)&&n.width>=4&&n.height>=4&&n.width*n.height<=1024*1024&&n.depth instanceof Float32Array&&n.depth.length===n.width*n.height&&[n.pose,n.projection,n.uv].every(t=>Array.isArray(t)&&t.length===16&&t.every(Number.isFinite)&&Math.abs(new Ke().fromArray(t).determinant())>1e-10)&&n.pose.slice(12,15).every(t=>Math.abs(t)<(e?1e6:80))}var pb,jt=class{f;toCamera;toWorld;invProjection;toViewUV;origin;constructor(e){this.f=e,this.toWorld=new Ke().fromArray(e.pose),this.toCamera=this.toWorld.clone().invert(),this.invProjection=new Ke().fromArray(e.projection).invert(),this.toViewUV=new Ke().fromArray(e.uv).invert(),this.origin=new T().setFromMatrixPosition(this.toWorld)}cached=[];points(e=this.f.depth){let t=this.cached.find(l=>l.depth===e);if(t)return t.points;let i=pb??=new ii(!1),a=e.length,s=i.space("view",400),r=i.space("depth",a*4),A=i.space("points",a*24),o=i.buffer,c=new Float64Array(o,s,50);c.set(this.toViewUV.elements,0),c.set(this.invProjection.elements,16),c.set(this.toWorld.elements,32),c[48]=this.f.width,c[49]=this.f.height,new Float32Array(o,r,a).set(e),i.kernels.points(s,r,A);let h=new Float64Array(i.buffer,A,a*3).slice();return this.cached.unshift({depth:e,points:h}),this.cached.length>3&&this.cached.pop(),h}pointsInto(e,t,i,a,s){let r=this.f.width*this.f.height,A=e.space("points-record",400),o=new Float64Array(e.buffer,A,50);o[0]=this.f.width,o[1]=this.f.height,o.set(this.toViewUV.elements,2),o.set(this.invProjection.elements,18),o.set(this.toWorld.elements,34);let c=Math.ceil(r/e.threads/16)*16,h=Math.ceil(r/c);e.parallel(uc,[h,A,t,i,a,s,r,c],h)}point(e,t,i,a=new T){let s=this.toViewUV.elements,r=this.invProjection.elements,A=this.toWorld.elements,o=(e+.5)/this.f.width,c=(t+.5)/this.f.height,h=1/(s[3]*o+s[7]*c+s[11]*0+s[15]),l=2*((s[0]*o+s[4]*c+s[8]*0+s[12])*h)-1,m=1-2*((s[1]*o+s[5]*c+s[9]*0+s[13])*h);h=1/(r[3]*l+r[7]*m+r[11]*0+r[15]);let f=(r[0]*l+r[4]*m+r[8]*0+r[12])*h,u=(r[1]*l+r[5]*m+r[9]*0+r[13])*h,p=(r[2]*l+r[6]*m+r[10]*0+r[14])*h,g=-i/p;return f*=g,u*=g,p*=g,h=1/(A[3]*f+A[7]*u+A[11]*p+A[15]),a.set((A[0]*f+A[4]*u+A[8]*p+A[12])*h,(A[1]*f+A[5]*u+A[9]*p+A[13])*h,(A[2]*f+A[6]*u+A[10]*p+A[14])*h)}pixel(e,t,i){let{projection:a,uv:s,width:r,height:A}=this.f,o=.5*(1+(a[0]*e+a[4]*t)/-i-a[8]),c=.5*(1-(a[1]*e+a[5]*t)/-i+a[9]),h=(o*s[0]+c*s[4]+s[12])*r,l=(o*s[1]+c*s[5]+s[13])*A;return h>=0&&l>=0&&h<r&&l<A?Math.floor(l)*r+Math.floor(h):-1}center(){let e=this.pixel(0,0,-1);return e<0?0:this.f.depth[e]}};function kC(n,e){if(!(e>0&&Number.isFinite(e)))return null;let t=n*100-e;return{cm:t,percent:100*t/e}}function LC(n,e){let t=new jt(n),i=0,a=0,s=0;for(let r of[.173,.5,.827])for(let A of[.239,.5,.761]){let o=new T(2*r-1,1-2*A,0).applyMatrix4(t.invProjection),c=t.pixel(o.x,o.y,o.z);if(c<0)continue;let h=e.getDepthInMeters(r,A);if(!Number.isFinite(h)||!h)continue;let l=Math.abs(h-n.depth[c]);i++,l>.003&&a++,s=Math.max(s,l)}return{compared:i,mismatches:a,maxDeltaM:s}}function OC(n){let e=new DataView(n),t=new TextDecoder;if(n.byteLength>48*1024**2||t.decode(n.slice(0,4))!=="XRD1")throw Error("Invalid capture");let i=[],a=4;for(;a<n.byteLength;){let s=e.getUint32(a,!0);if(a+=4,s>4096||i.length>=500)throw Error("Invalid header");let r=JSON.parse(t.decode(n.slice(a,a+s)));a+=s;let A=a+4*r.width*r.height,o={...r,depth:new Float32Array(n.slice(a,A))};if(!gb(o))throw Error("Invalid depth frame");i.push(o),a=A}if(!i.length)throw Error("Empty capture");return i}var HC=(function(){var n="b9H79TebbbeJq9Geueu9Geub9Gbb9Gvuuuuueu9Gduueu9Gluuuueu9Gvuuuuub9Gouuuuuub9Gluuuub9GiuuueuiKLdilevlevlooroowwvwbDDbelve9Weiiviebeoweuec:G:Qdkr;RiOo9TW9T9VV95dbH9F9F939H79T9F9J9H229F9Jt9VV7bb8A9TW79O9V9Wt9FW9U9J9V9KW9wWVtW949c919M9MWVbe8F9TW79O9V9Wt9FW9U9J9V9KW9wWVtW949c919M9MWV9c9V919U9KbdE9TW79O9V9Wt9FW9U9J9V9KW9wWVtW949wWV79P9V9UbiY9TW79O9V9Wt9FW9U9J9V9KW69U9KW949c919M9MWVbl8E9TW79O9V9Wt9FW9U9J9V9KW69U9KW949c919M9MWV9c9V919U9Kbv8A9TW79O9V9Wt9FW9U9J9V9KW69U9KW949wWV79P9V9UboE9TW79O9V9Wt9FW9U9J9V9KW69U9KW949tWG91W9U9JWbra9TW79O9V9Wt9FW9U9J9V9KW69U9KW949tWG91W9U9JW9c9V919U9KbwL9TW79O9V9Wt9FW9U9J9V9KWS9P2tWV9p9JtbDK9TW79O9V9Wt9FW9U9J9V9KWS9P2tWV9r919HtbqL9TW79O9V9Wt9FW9U9J9V9KWS9P2tWVT949WbkE9TW79O9V9Wt9F9V9Wt9P9T9P96W9wWVtW94J9H9J9OWbPa9TW79O9V9Wt9F9V9Wt9P9T9P96W9wWVtW94J9H9J9OW9ttV9P9Wbsa9TW79O9V9Wt9F9V9Wt9P9T9P96W9wWVtW94SWt9J9O9sW9T9H9WbzK9TW79O9V9Wt9F79W9Ht9P9H29t9VVt9sW9T9H9WbHl79IV9RbODwebcekdQXq;A9pLdbk;QqeKu8Jjjjjbcjo9Rgv8Kjjjjbcbhodnalcefae0mbabcbRbN:kjjbc:GeV86bbavcjdfcbcjdzNjjjb8AdnaiTmbavcjdfadalz:tjjjb8Akabaefhrabcefhwavalfcbcbcjdal9RalcFe0EzNjjjb8Aavavcjdfalz:tjjjbhDcj;abal9Uc;WFbGgecjdaecjd6Ehqcbhkindndnaiak9nmbaDcjlfcbcjdzNjjjb8Aaqaiak9Rakaqfai6Egxcsfgecl4cifcd4hmadakal2fhPdndndnaec9WGgsTmbcbhzaPhHawhOxekdnaxmbalheinaraw9Ram6miawcbamzNjjjbamfhwaecufgembxvkkcbhAaPhOinaDaAfRbbhCaDcjlfheaOhoaxhXinaeaoRbbgQaC9RgCcetaCcKtcK91cr4786bbaoalfhoaecefheaQhCaXcufgXmbkaraw9Ram6mdaOcefhOawcbamzNjjjbamfhwaAcefgAal9hmbxlkkindnaxTmbaDazfRbbhCaDcjlfheaHhoaxhXinaeaoRbbgQaC9RgCcetaCcKtcK91cr4786bbaoalfhoaecefheaQhCaXcufgXmbkkaraO9Ram6mearaOcbamzNjjjbgLamfgw9RcK6mecbhKaDcjlfhOinaDcjlfaKfhYcwhAczhQceheindndnaegXce9hmbcuhoaYRbbmecbhodninaogecsSmeaecefhoaOaefcefRbbTmbkkcucbaecs6EhoxekaXcethocuaXtc;:bGcFb7hCcbheinaoaCaOaefRbb9nfhoaecefgecz9hmbkkaoaQaoaQ6geEhQaXaAaeEhAaXcetheaXcl6mbkdndndndnaAcufPdiebkaLaKco4fgeaeRbbcdciaAclSEaKci4coGtV86bbaAcw9hmeawaY8Pbb83bbawcwfaYcwf8Pbb83bbawczfhwxdkaLaKco4fgeaeRbbceaKci4coGtV86bbkdncwaA9Tg8Ambinawcb86bbawcefhwxbkkcuaAtcu7hYcbhEaOh3ina3hea8AhCcbhoinaeRbbgQaYcFeGgXaQaX6EaoaAtVhoaecefheaCcufgCmbkawao86bba3a8Afh3awcefhwaEa8AfgEcz6mbkcbheindnaOaefRbbgoaX6mbawao86bbawcefhwkaecefgecz9hmbkkdnaKczfgKas9pmbaOczfhOaraw9RcL0mekkaKas6meawTmeaHcefhHawhOazcefgzalSmixbkkcbhoxikcbhoaraw9Ralcaalca0E6mddnalc8F0mbawcbcaal9RgezNjjjbaefhwkawaDcjdfalz:tjjjbalfab9RhoxdkaDaPaxcufal2falz:tjjjb8Aaxakfhkawmbkcbhokavcjof8Kjjjjbaok9heeuaecaaeca0Eabcj;abae9Uc;WFbGgdcjdadcjd6Egdfcufad9Uae2adcl4cifcd4adV2fcefkmbcbabBdN:kjjbk:zse5u8Jjjjjbc;ae9Rgl8Kjjjjbcbhvdnaici9UgocHfae0mbabcbyd:e:kjjbgrc;GeV86bbalc;abfcFecjezNjjjb8AalcUfgw9cu83ibalc8WfgD9cu83ibalcyfgq9cu83ibalcafgk9cu83ibalcKfgx9cu83ibalczfgm9cu83ibal9cu83iwal9cu83ibabaefc9WfhPabcefgsaofhednaiTmbcmcsarcb9kgzEhHcbhOcbhAcbhCcbhXcbhQindnaeaP9nmbcbhvxikaQcufhvadaCcdtfgLydbhKaLcwfydbhYaLclfydbh8AcbhEdndndninalc;abfavcsGcitfgoydlh3dndndnaoydbgoaK9hmba3a8ASmekdnaoa8A9hmba3aY9hmbaEcefhExekaoaY9hmea3aK9hmeaEcdfhEkaEc870mdaXcufhvaLaEciGcx2goc:y1jjbfydbcdtfydbh3aLaocN1jjbfydbcdtfydbh8AaLaoc:q1jjbfydbcdtfydbhKcbhodnindnalavcsGcdtfydba39hmbaohYxdkcuhYavcufhvaocefgocz9hmbkkaOa3aOSgvaYce9iaYaH9oVgoGfhOdndndncbcsavEaYaoEgvcs9hmbarce9imba3a3aAa3cefaASgvEgAcefSmecmcsavEhvkasavaEcdtc;WeGV86bbavcs9hmea3aA9Rgvcetavc8F917hvinaeavcFb0crtavcFbGV86bbaecefheavcje6hoavcr4hvaoTmbka3hAxvkcPhvasaEcdtcPV86bba3hAkavTmiavaH9omicdhocehEaQhYxlkavcufhvaEclfgEc;ab9hmbkkdnaLceaYaOSceta8AaOSEcx2gvc:q1jjbfydbcdtfydbgKTaLavcN1jjbfydbcdtfydbg8AceSGaLavc:y1jjbfydbcdtfydbg3cdSGaOcb9hGazGg5ce9hmbaw9cu83ibaD9cu83ibaq9cu83ibak9cu83ibax9cu83ibam9cu83ibal9cu83iwal9cu83ibcbhOkcbhEaXcufgvhodnindnalaocsGcdtfydba8A9hmbaEhYxdkcuhYaocufhoaEcefgEcz9hmbkkcbhodnindnalavcsGcdtfydba39hmbaohExdkcuhEavcufhvaocefgocz9hmbkkaOaKaOSg8EfhLdndnaYcm0mbaYcefhYxekcbcsa8AaLSgvEhYaLavfhLkdndnaEcm0mbaEcefhExekcbcsa3aLSgvEhEaLavfhLkc9:cua8EEh8FcbhvaEaYcltVgacFeGhodndndninavcj1jjbfRbbaoSmeavcefgvcz9hmbxdkka5aKaO9havcm0VVmbasavc;WeV86bbxekasa8F86bbaeaa86bbaecefhekdna8EmbaKaA9Rgvcetavc8F917hvinaeavcFb0gocrtavcFbGV86bbavcr4hvaecefheaombkaKhAkdnaYcs9hmba8AaA9Rgvcetavc8F917hvinaeavcFb0gocrtavcFbGV86bbavcr4hvaecefheaombka8AhAkdnaEcs9hmba3aA9Rgvcetavc8F917hvinaeavcFb0gocrtavcFbGV86bbavcr4hvaecefheaombka3hAkalaXcdtfaKBdbaXcefcsGhvdndnaYPzbeeeeeeeeeeeeeebekalavcdtfa8ABdbaXcdfcsGhvkdndnaEPzbeeeeeeeeeeeeeebekalavcdtfa3BdbavcefcsGhvkcihoalc;abfaQcitfgEaKBdlaEa8ABdbaQcefcsGhYcdhEavhXaLhOxekcdhoalaXcdtfa3BdbcehEaXcefcsGhXaQhYkalc;abfaYcitfgva8ABdlava3Bdbalc;abfaQaEfcsGcitfgva3BdlavaKBdbascefhsaQaofcsGhQaCcifgCai6mbkkcbhvaeaP0mbcbhvinaeavfavcj1jjbfRbb86bbavcefgvcz9hmbkaeab9Ravfhvkalc;aef8KjjjjbavkZeeucbhddninadcefgdc8F0meceadtae6mbkkadcrfcFeGcr9Uci2cdfabci9U2cHfkmbcbabBd:e:kjjbk:ydewu8Jjjjjbcz9Rhlcbhvdnaicvfae0mbcbhvabcbRb:e:kjjbc;qeV86bbal9cb83iwabcefhoabaefc98fhrdnaiTmbcbhwcbhDindnaoar6mbcbskadaDcdtfydbgqalcwfawaqav9Rgvavc8F91gv7av9Rc507gwcdtfgkydb9Rgvc8E91c9:Gavcdt7awVhvinaoavcFb0gecrtavcFbGV86bbavcr4hvaocefhoaembkakaqBdbaqhvaDcefgDai9hmbkkcbhvaoar0mbaocbBbbaoab9RclfhvkavkBeeucbhddninadcefgdc8F0meceadtae6mbkkadcwfcFeGcr9Uab2cvfk:bvli99dui99ludnaeTmbcuadcetcuftcu7:Yhvdndncuaicuftcu7:YgoJbbbZMgr:lJbbb9p9DTmbar:Ohwxekcjjjj94hwkcbhicbhDinalclfIdbgrJbbbbJbbjZalIdbgq:lar:lMalcwfIdbgk:lMgr:varJbbbb9BEgrNhxaqarNhrdndnakJbbbb9GTmbaxhqxekJbbjZar:l:tgqaq:maxJbbbb9GEhqJbbjZax:l:tgxax:marJbbbb9GEhrkdndnalcxfIdbgxJbbj:;axJbbj:;9GEgkJbbjZakJbbjZ9FEavNJbbbZJbbb:;axJbbbb9GEMgx:lJbbb9p9DTmbax:Ohmxekcjjjj94hmkdndnaqJbbj:;aqJbbj:;9GEgxJbbjZaxJbbjZ9FEaoNJbbbZJbbb:;aqJbbbb9GEMgq:lJbbb9p9DTmbaq:OhPxekcjjjj94hPkdndnarJbbj:;arJbbj:;9GEgqJbbjZaqJbbjZ9FEaoNJbbbZJbbb:;arJbbbb9GEMgr:lJbbb9p9DTmbar:Ohsxekcjjjj94hskdndnadcl9hmbabaifgzas86bbazcifam86bbazcdfaw86bbazcefaP86bbxekabaDfgzas87ebazcofam87ebazclfaw87ebazcdfaP87ebkalczfhlaiclfhiaDcwfhDaecufgembkkk;hlld99eud99eudnaeTmbdndncuaicuftcu7:YgvJbbbZMgo:lJbbb9p9DTmbao:Ohixekcjjjj94hikaic;8FiGhrinabcofcicdalclfIdb:lalIdb:l9EgialcwfIdb:lalaicdtfIdb:l9EEgialcxfIdb:lalaicdtfIdb:l9EEgiarV87ebdndnJbbj:;JbbjZalaicdtfIdbJbbbb9DEgoalaicd7cdtfIdbJ;Zl:1ZNNgwJbbj:;awJbbj:;9GEgDJbbjZaDJbbjZ9FEavNJbbbZJbbb:;awJbbbb9GEMgw:lJbbb9p9DTmbaw:Ohqxekcjjjj94hqkabcdfaq87ebdndnalaicefciGcdtfIdbJ;Zl:1ZNaoNgwJbbj:;awJbbj:;9GEgDJbbjZaDJbbjZ9FEavNJbbbZJbbb:;awJbbbb9GEMgw:lJbbb9p9DTmbaw:Ohqxekcjjjj94hqkabaq87ebdndnaoalaicufciGcdtfIdbJ;Zl:1ZNNgoJbbj:;aoJbbj:;9GEgwJbbjZawJbbjZ9FEavNJbbbZJbbb:;aoJbbbb9GEMgo:lJbbb9p9DTmbao:Ohixekcjjjj94hikabclfai87ebabcwfhbalczfhlaecufgembkkk;3viDue99eu8Jjjjjbcjd9Rgo8Kjjjjbadcd4hrdndndndnavcd9hmbadcl6meaohwarhDinawc:CuBdbawclfhwaDcufgDmbkaeTmiadcl6mdarcdthqalhkcbhxinaohwakhDarhminawawydbgPcbaDIdbgs:8cL4cFeGc:cufasJbbbb9BEgzaPaz9kEBdbaDclfhDawclfhwamcufgmmbkakaqfhkaxcefgxaeSmixbkkaeTmdxekaeTmekarcdthkavce9hhqadcl6hdcbhxindndndnaqmbadmdc:CuhDalhwarhminaDcbawIdbgs:8cL4cFeGc:cufasJbbbb9BEgPaDaP9kEhDawclfhwamcufgmmbxdkkc:CuhDdndnavPleddbdkadmdaohwalhmarhPinawcbamIdbgs:8cL4cFeGgzc;:bazc;:b9kEc:cufasJbbbb9BEBdbamclfhmawclfhwaPcufgPmbxdkkadmecbhwarhminaoawfcbalawfIdbgs:8cL4cFeGgPc8AaPc8A9kEc:cufasJbbbb9BEBdbawclfhwamcufgmmbkkadmbcbhwarhPinaDhmdnavceSmbaoawfydbhmkdndnalawfIdbgscjjj;8iamai9RcefgmcLt9R::NJbbbZJbbb:;asJbbbb9GEMgs:lJbbb9p9DTmbas:Ohzxekcjjjj94hzkabawfazcFFFrGamcKtVBdbawclfhwaPcufgPmbkkabakfhbalakfhlaxcefgxae9hmbkkaocjdf8Kjjjjbk;HqdCui998Jjjjjbc:qd9Rgv8Kjjjjbavc:Sefcbc;KbzNjjjb8AcbhodnadTmbcbhoaiTmbdnabae9hmbavcuadcdtgradcFFFFi0Ecbyd:m:kjjbHjjjjbbgeBd:SeavceBd:mdaeabarz:tjjjb8Akavc:GefcwfcbBdbav9cb83i:Geavc:Gefaeadaiavc:Sefz:njjjbavyd:Gehwadci9UgDcbyd:m:kjjbHjjjjbbhravc:Sefavyd:mdgqcdtfarBdbavaqcefgkBd:mdarcbaDzNjjjbhxavc:SefakcdtfcuaicdtaicFFFFi0Ecbyd:m:kjjbHjjjjbbgmBdbavaqcdfgPBd:mdawhramhkinakalIdbalarydbgscwascw6Ecdtfc;ebfIdbMUdbarclfhrakclfhkaicufgimbkavc:SefaPcdtfcuaDcdtadcFFFF970Ecbyd:m:kjjbHjjjjbbgPBdbdnadci6mbaehraPhkaDhiinakamarydbcdtfIdbamarclfydbcdtfIdbMamarcwfydbcdtfIdbMUdbarcxfhrakclfhkaicufgimbkkaqcifhoavc;qbfhzavhravyd:KehHavyd:OehOcbhscbhkcbhAcehCinarhXcihQaeakci2gLcdtfgrydbhdarclfydbhqabaAcx2fgicwfarcwfydbgKBdbaiclfaqBdbaiadBdbaxakfce86bbazaKBdwazaqBdlazadBdbaPakcdtfcbBdbdnasTmbcihQaXhiinazaQcdtfaiydbgrBdbaQaraK9harad9haraq9hGGfhQaiclfhiascufgsmbkkaAcefhAcbhsinaOaHaeasaLfcdtfydbcdtgifydbcdtfgKhrawaifgqydbgdhidnadTmbdninarydbakSmearclfhraicufgiTmdxbkkaraKadcdtfc98fydbBdbaqaqydbcufBdbkascefgsci9hmbkdndnaQTmbcuhkJbbbbhYcbhqavyd:KehKavyd:OehLindndnawazaqcdtfydbcdtgsfydbgrmbaqcefhqxekaqcs0hiamasfgdIdbh8AadalcbaqcefgqaiEcdtfIdbalarcwarcw6Ecdtfc;ebfIdbMgEUdbaEa8A:thEarcdthiaLaKasfydbcdtfhrinaParydbgscdtfgdaEadIdbMg8AUdba8AaYaYa8A9DgdEhYasakadEhkarclfhraic98fgimbkkaqaQ9hmbkakcu9hmekaCaD9pmdindnaxaCfRbbmbaChkxdkaDaCcefgC9hmbxikkaQczaQcz6EhsazhraXhzakcu9hmbkkaocdtavc:Seffc98fhrdninaoTmearydbcbyd1:kjjbH:bjjjbbarc98fhraocufhoxbkkavc:qdf8Kjjjjbk;IlevucuaicdtgvaicFFFFi0Egocbyd:m:kjjbHjjjjbbhralalyd9GgwcdtfarBdbalawcefBd9GabarBdbaocbyd:m:kjjbHjjjjbbhralalyd9GgocdtfarBdbalaocefBd9GabarBdlcuadcdtadcFFFFi0Ecbyd:m:kjjbHjjjjbbhralalyd9GgocdtfarBdbalaocefBd9GabarBdwabydbcbavzNjjjb8Aadci9UhDdnadTmbabydbhoaehladhrinaoalydbcdtfgvavydbcefBdbalclfhlarcufgrmbkkdnaiTmbabydbhlabydlhrcbhvaihoinaravBdbarclfhralydbavfhvalclfhlaocufgombkkdnadci6mbabydlhrabydwhvcbhlinaecwfydbhoaeclfydbhdaraeydbcdtfgwawydbgwcefBdbavawcdtfalBdbaradcdtfgdadydbgdcefBdbavadcdtfalBdbaraocdtfgoaoydbgocefBdbavaocdtfalBdbaecxfheaDalcefgl9hmbkkdnaiTmbabydlheabydbhlinaeaeydbalydb9RBdbalclfhlaeclfheaicufgimbkkkQbabaeadaic:01jjbz:mjjjbkQbabaeadaic:C:jjjbz:mjjjbk9DeeuabcFeaicdtzNjjjbhlcbhbdnadTmbindnalaeydbcdtfgiydbcu9hmbaiabBdbabcefhbkaeclfheadcufgdmbkkabk;Wkivuo99lu8Jjjjjbc;W;Gb9Rgl8Kjjjjbcbhvalcj;Gbfcbc;KbzNjjjb8AalcuadcdtadcFFFFi0Egocbyd:m:kjjbHjjjjbbgrBdj9GalceBd;G9GalcFFF;7rBdwal9cFFF;7;3FF:;Fb83dbalcFFF97Bd;S9Gal9cFFF;7FFF:;u83d;K9Gaicd4hwdndnadmbJFFuFhDJFFuuhqJFFuuhkJFFuFhxJFFuuhmJFFuFhPxekawcdthsaehzincbhiinalaifgHazaifIdbgDaHIdbgxaxaD9EEUdbalc;K;GbfaifgHaDaHIdbgxaxaD9DEUdbaiclfgicx9hmbkazasfhzavcefgvad9hmbkalIdwhqalId;S9GhDalIdlhkalId;O9GhxalIdbhmalId;K9GhPkdndnadTmbJbbbbJbbjZJbbbbaPam:tgPaPJbbbb9DEgPaxak:tgxaxaP9DEgxaDaq:tgDaDax9DEgD:vaDJbbbb9BEhDawcdthsarhHadhzindndnaDaeIdbam:tNJb;au9eNJbbbZMgx:lJbbb9p9DTmbax:Ohixekcjjjj94hikaicztaicwtcj;GiGVaicsGVc:p;G:dKGcH2c;d;H:WKGcv2c;j:KM;jbGhvdndnaDaeclfIdbak:tNJb;au9eNJbbbZMgx:lJbbb9p9DTmbax:Ohixekcjjjj94hikaicztaicwtcj;GiGVaicsGVc:p;G:dKGcH2c;d;H:WKGcq2cM;j:KMeGavVhvdndnaDaecwfIdbaq:tNJb;au9eNJbbbZMgx:lJbbb9p9DTmbax:Ohixekcjjjj94hikaHavaicztaicwtcj;GiGVaicsGVc:p;G:dKGcH2c;d;H:WKGcC2c:KM;j:KdGVBdbaeasfheaHclfhHazcufgzmbkalcbcj;GbzNjjjbhiarhHadheinaiaHydbgzcFrGcx2fgvavydbcefBdbaiazcq4cFrGcx2fgvavydlcefBdlaiazcC4cFrGcx2fgzazydwcefBdwaHclfhHaecufgembxdkkalcbcj;GbzNjjjb8AkcbhHcbhzcbhecbhvinalaHfgiydbhsaiazBdbaicwfgwydbhOawavBdbaiclfgiydbhwaiaeBdbasazfhzaOavfhvawaefheaHcxfgHcj;Gb9hmbkcbhHalaocbyd:m:kjjbHjjjjbbgiBd:e9GdnadTmbabhzinazaHBdbazclfhzadaHcefgH9hmbkabhHadhzinalaraHydbgecdtfydbcFrGcx2fgvavydbgvcefBdbaiavcdtfaeBdbaHclfhHazcufgzmbkaihHadhzinalaraHydbgecdtfydbcq4cFrGcx2fgvavydlgvcefBdlabavcdtfaeBdbaHclfhHazcufgzmbkabhHadhzinalaraHydbgecdtfydbcC4cFrGcx2fgvavydwgvcefBdwaiavcdtfaeBdbaHclfhHazcufgzmbkcbhHinabaiydbcdtfaHBdbaiclfhiadaHcefgH9hmbkkclhidninaic98Smealcj;Gbfaifydbcbyd1:kjjbH:bjjjbbaic98fhixbkkalc;W;Gbf8Kjjjjbk9teiucbcbyd:q:kjjbgeabcifc98GfgbBd:q:kjjbdndnabZbcztgd9nmbcuhiabad9RcFFifcz4nbcuSmekaehikaik;LeeeudndnaeabVciGTmbabhixekdndnadcz9pmbabhixekabhiinaiaeydbBdbaiclfaeclfydbBdbaicwfaecwfydbBdbaicxfaecxfydbBdbaeczfheaiczfhiadc9Wfgdcs0mbkkadcl6mbinaiaeydbBdbaeclfheaiclfhiadc98fgdci0mbkkdnadTmbinaiaeRbb86bbaicefhiaecefheadcufgdmbkkabk;aeedudndnabciGTmbabhixekaecFeGc:b:c:ew2hldndnadcz9pmbabhixekabhiinaialBdbaicxfalBdbaicwfalBdbaiclfalBdbaiczfhiadc9Wfgdcs0mbkkadcl6mbinaialBdbaiclfhiadc98fgdci0mbkkdnadTmbinaiae86bbaicefhiadcufgdmbkkabk9teiucbcbyd:q:kjjbgeabcrfc94GfgbBd:q:kjjbdndnabZbcztgd9nmbcuhiabad9RcFFifcz4nbcuSmekaehikaik9:eiuZbhedndncbyd:q:kjjbgdaecztgi9nmbcuheadai9RcFFifcz4nbcuSmekadhekcbabae9Rcifc98Gcbyd:q:kjjbfgdBd:q:kjjbdnadZbcztge9nmbadae9RcFFifcz4nb8Akkk:Iddbcjwk:edb4:h9w9N94:P:gW:j9O:ye9Pbbbbbbebbbdbbbebbbdbbbbbbbdbbbbbbbebbbbbbb:l29hZ;69:9kZ;N;76Z;rg97Z;z;o9xZ8J;B85Z;:;u9yZ;b;k9HZ:2;Z9DZ9e:l9mZ59A8KZ:r;T3Z:A:zYZ79OHZ;j4::8::Y:D9V8:bbbb9s:49:Z8R:hBZ9M9M;M8:L;z;o8:;8:PG89q;x:J878R:hQ8::M:B;e87bbbbbbjZbbjZbbjZ:E;V;N8::Y:DsZ9i;H;68:xd;R8:;h0838:;W:NoZbbbb:WV9O8:uf888:9i;H;68:9c9G;L89;n;m9m89;D8Ko8:bbbbf:8tZ9m836ZS:2AZL;zPZZ818EZ9e:lxZ;U98F8:819E;68:bc:eqkzebbbebbbdbbba:vbb",e=new Uint8Array([32,0,65,2,1,106,34,33,3,128,11,4,13,64,6,253,10,7,15,116,127,5,8,12,40,16,19,54,20,9,27,255,113,17,42,67,24,23,146,148,18,14,22,45,70,69,56,114,101,21,25,63,75,136,108,28,118,29,73,115]);if(typeof WebAssembly!="object")return{supported:!1};var t,i=WebAssembly.instantiate(a(n),{}).then(function(f){t=f.instance,t.exports.__wasm_call_ctors(),t.exports.meshopt_encodeVertexVersion(0),t.exports.meshopt_encodeIndexVersion(1)});function a(f){for(var u=new Uint8Array(f.length),p=0;p<f.length;++p){var g=f.charCodeAt(p);u[p]=g>96?g-97:g>64?g-39:g+4}for(var d=0,p=0;p<f.length;++p)u[d++]=u[p]<60?e[u[p]]:(u[p]-60)*64+u[++p];return u.buffer.slice(0,d)}function s(f){if(!f)throw new Error("Assertion failed")}function r(f){return new Uint8Array(f.buffer,f.byteOffset,f.byteLength)}function A(f,u,p,g){var d=t.exports.sbrk,b=d(u.length*4),E=d(p*4),I=new Uint8Array(t.exports.memory.buffer),C=r(u);I.set(C,b),g&&g(b,b,u.length,p);var x=f(E,b,u.length,p);I=new Uint8Array(t.exports.memory.buffer);var v=new Uint32Array(p);new Uint8Array(v.buffer).set(I.subarray(E,E+p*4)),C.set(I.subarray(b,b+u.length*4)),d(b-d(0));for(var _=0;_<u.length;++_)u[_]=v[u[_]];return[v,x]}function o(f,u,p,g){var d=t.exports.sbrk,b=d(p*4),E=d(p*g),I=new Uint8Array(t.exports.memory.buffer);I.set(r(u),E),f(b,E,p,g),I=new Uint8Array(t.exports.memory.buffer);var C=new Uint32Array(p);return new Uint8Array(C.buffer).set(I.subarray(b,b+p*4)),d(b-d(0)),C}function c(f,u,p,g,d){var b=t.exports.sbrk,E=b(u),I=b(g*d),C=new Uint8Array(t.exports.memory.buffer);C.set(r(p),I);var x=f(E,u,I,g,d),v=new Uint8Array(x);return v.set(C.subarray(E,E+x)),b(E-b(0)),v}function h(f){for(var u=0,p=0;p<f.length;++p){var g=f[p];u=u<g?g:u}return u}function l(f,u){if(s(u==2||u==4),u==4)return new Uint32Array(f.buffer,f.byteOffset,f.byteLength/4);var p=new Uint16Array(f.buffer,f.byteOffset,f.byteLength/2);return new Uint32Array(p)}function m(f,u,p,g,d,b,E){var I=t.exports.sbrk,C=I(p*g),x=I(p*b),v=new Uint8Array(t.exports.memory.buffer);v.set(r(u),x),f(C,p,g,d,x,E);var _=new Uint8Array(p*g);return _.set(v.subarray(C,C+p*g)),I(C-I(0)),_}return{ready:i,supported:!0,reorderMesh:function(f,u,p){var g=u?p?t.exports.meshopt_optimizeVertexCacheStrip:t.exports.meshopt_optimizeVertexCache:void 0;return A(t.exports.meshopt_optimizeVertexFetchRemap,f,h(f)+1,g)},reorderPoints:function(f,u){return s(f instanceof Float32Array),s(f.length%u==0),s(u>=3),o(t.exports.meshopt_spatialSortRemap,f,f.length/u,u*4)},encodeVertexBuffer:function(f,u,p){s(p>0&&p<=256),s(p%4==0);var g=t.exports.meshopt_encodeVertexBufferBound(u,p);return c(t.exports.meshopt_encodeVertexBuffer,g,f,u,p)},encodeIndexBuffer:function(f,u,p){s(p==2||p==4),s(u%3==0);var g=l(f,p),d=t.exports.meshopt_encodeIndexBufferBound(u,h(g)+1);return c(t.exports.meshopt_encodeIndexBuffer,d,g,u,4)},encodeIndexSequence:function(f,u,p){s(p==2||p==4);var g=l(f,p),d=t.exports.meshopt_encodeIndexSequenceBound(u,h(g)+1);return c(t.exports.meshopt_encodeIndexSequence,d,g,u,4)},encodeGltfBuffer:function(f,u,p,g){var d={ATTRIBUTES:this.encodeVertexBuffer,TRIANGLES:this.encodeIndexBuffer,INDICES:this.encodeIndexSequence};return s(d[g]),d[g](f,u,p)},encodeFilterOct:function(f,u,p,g){return s(p==4||p==8),s(g>=1&&g<=16),m(t.exports.meshopt_encodeFilterOct,f,u,p,g,16)},encodeFilterQuat:function(f,u,p,g){return s(p==8),s(g>=4&&g<=16),m(t.exports.meshopt_encodeFilterQuat,f,u,p,g,16)},encodeFilterExp:function(f,u,p,g,d){s(p>0&&p%4==0),s(g>=1&&g<=24);var b={Separate:0,SharedVector:1,SharedComponent:2,Clamped:3};return m(t.exports.meshopt_encodeFilterExp,f,u,p,g,p,d?b[d]:1)}}})();var VC=(function(){var n="b9H79Tebbbe8Fv9Gbb9Gvuuuuueu9Giuuub9Geueu9Giuuueuikqbeeedddillviebeoweuec:q:Odkr;leDo9TW9T9VV95dbH9F9F939H79T9F9J9H229F9Jt9VV7bb8A9TW79O9V9Wt9F9KW9J9V9KW9wWVtW949c919M9MWVbeY9TW79O9V9Wt9F9KW9J9V9KW69U9KW949c919M9MWVbdE9TW79O9V9Wt9F9KW9J9V9KW69U9KW949tWG91W9U9JWbiL9TW79O9V9Wt9F9KW9J9V9KWS9P2tWV9p9JtblK9TW79O9V9Wt9F9KW9J9V9KWS9P2tWV9r919HtbvL9TW79O9V9Wt9F9KW9J9V9KWS9P2tWVT949Wbol79IV9Rbrq;w8Wqdbk;esezu8Jjjjjbcj;eb9Rgv8Kjjjjbc9:hodnadcefal0mbcuhoaiRbbc:Ge9hmbavaialfgrad9Radz1jjjbhwcj;abad9Uc;WFbGgocjdaocjd6EhDaicefhocbhqdnindndndnaeaq9nmbaDaeaq9RaqaDfae6Egkcsfglcl4cifcd4hxalc9WGgmTmecbhPawcjdfhsaohzinaraz9Rax6mvarazaxfgo9RcK6mvczhlcbhHinalgic9WfgOawcj;cbffhldndndndndnazaOco4fRbbaHcoG4ciGPlbedibkal9cb83ibalcwf9cb83ibxikalaoRblaoRbbgOco4gAaAciSgAE86bbawcj;cbfaifglcGfaoclfaAfgARbbaOcl4ciGgCaCciSgCE86bbalcVfaAaCfgARbbaOcd4ciGgCaCciSgCE86bbalc7faAaCfgARbbaOciGgOaOciSgOE86bbalctfaAaOfgARbbaoRbegOco4gCaCciSgCE86bbalc91faAaCfgARbbaOcl4ciGgCaCciSgCE86bbalc4faAaCfgARbbaOcd4ciGgCaCciSgCE86bbalc93faAaCfgARbbaOciGgOaOciSgOE86bbalc94faAaOfgARbbaoRbdgOco4gCaCciSgCE86bbalc95faAaCfgARbbaOcl4ciGgCaCciSgCE86bbalc96faAaCfgARbbaOcd4ciGgCaCciSgCE86bbalc97faAaCfgARbbaOciGgOaOciSgOE86bbalc98faAaOfgORbbaoRbigoco4gAaAciSgAE86bbalc99faOaAfgORbbaocl4ciGgAaAciSgAE86bbalc9:faOaAfgORbbaocd4ciGgAaAciSgAE86bbalcufaOaAfglRbbaociGgoaociSgoE86bbalaofhoxdkalaoRbwaoRbbgOcl4gAaAcsSgAE86bbawcj;cbfaifglcGfaocwfaAfgARbbaOcsGgOaOcsSgOE86bbalcVfaAaOfgORbbaoRbegAcl4gCaCcsSgCE86bbalc7faOaCfgORbbaAcsGgAaAcsSgAE86bbalctfaOaAfgORbbaoRbdgAcl4gCaCcsSgCE86bbalc91faOaCfgORbbaAcsGgAaAcsSgAE86bbalc4faOaAfgORbbaoRbigAcl4gCaCcsSgCE86bbalc93faOaCfgORbbaAcsGgAaAcsSgAE86bbalc94faOaAfgORbbaoRblgAcl4gCaCcsSgCE86bbalc95faOaCfgORbbaAcsGgAaAcsSgAE86bbalc96faOaAfgORbbaoRbvgAcl4gCaCcsSgCE86bbalc97faOaCfgORbbaAcsGgAaAcsSgAE86bbalc98faOaAfgORbbaoRbogAcl4gCaCcsSgCE86bbalc99faOaCfgORbbaAcsGgAaAcsSgAE86bbalc9:faOaAfgORbbaoRbrgocl4gAaAcsSgAE86bbalcufaOaAfglRbbaocsGgoaocsSgoE86bbalaofhoxekalao8Pbb83bbalcwfaocwf8Pbb83bbaoczfhokdnaiam9pmbaHcdfhHaiczfhlarao9RcL0mekkaiam6mvaoTmvdnakTmbawaPfRbbhHawcj;cbfhlashiakhOinaialRbbgzce4cbazceG9R7aHfgH86bbaiadfhialcefhlaOcufgOmbkkascefhsaohzaPcefgPad9hmbxikkcbc99arao9Radcaadca0ESEhoxlkaoaxad2fhCdnakmbadhlinaoTmlarao9Rax6mlaoaxfhoalcufglmbkaChoxekcbhmawcjdfhAinarao9Rax6miawamfRbbhHawcj;cbfhlaAhiakhOinaialRbbgzce4cbazceG9R7aHfgH86bbaiadfhialcefhlaOcufgOmbkaAcefhAaoaxfhoamcefgmad9hmbkaChokabaqad2fawcjdfakad2z1jjjb8Aawawcjdfakcufad2fadz1jjjb8Aakaqfhqaombkc9:hoxekc9:hokavcj;ebf8Kjjjjbaok;cseHu8Jjjjjbc;ae9Rgv8Kjjjjbc9:hodnaeci9UgrcHfal0mbcuhoaiRbbgwc;WeGc;Ge9hmbawcsGgwce0mbavc;abfcFecjez:jjjjb8AavcUf9cu83ibavc8Wf9cu83ibavcyf9cu83ibavcaf9cu83ibavcKf9cu83ibavczf9cu83ibav9cu83iwav9cu83ibaialfc9WfhDaicefgqarfhidnaeTmbcmcsawceSEhkcbhxcbhmcbhPcbhwcbhlindnaiaD9nmbc9:hoxikdndnaqRbbgoc;Ve0mbavc;abfalaocu7gscl4fcsGcitfgzydlhrazydbhzdnaocsGgHak9pmbavawasfcsGcdtfydbaxaHEhoaHThsdndnadcd9hmbabaPcetfgHaz87ebaHclfao87ebaHcdfar87ebxekabaPcdtfgHazBdbaHcwfaoBdbaHclfarBdbkaxasfhxcdhHavawcdtfaoBdbawasfhwcehsalhOxdkdndnaHcsSmbaHc987aHamffcefhoxekaicefhoai8SbbgHcFeGhsdndnaHcu9mmbaohixekaicvfhiascFbGhscrhHdninao8SbbgOcFbGaHtasVhsaOcu9kmeaocefhoaHcrfgHc8J9hmbxdkkaocefhikasce4cbasceG9R7amfhokdndnadcd9hmbabaPcetfgHaz87ebaHclfao87ebaHcdfar87ebxekabaPcdtfgHazBdbaHcwfaoBdbaHclfarBdbkcdhHavawcdtfaoBdbcehsawcefhwalhOaohmxekdnaocpe0mbaxcefgHavawaDaocsGfRbbgocl49RcsGcdtfydbaocz6gzEhravawao9RcsGcdtfydbaHazfgAaocsGgHEhoaHThCdndnadcd9hmbabaPcetfgHax87ebaHclfao87ebaHcdfar87ebxekabaPcdtfgHaxBdbaHcwfaoBdbaHclfarBdbkcdhsavawcdtfaxBdbavawcefgwcsGcdtfarBdbcihHavc;abfalcitfgOaxBdlaOarBdbavawazfgwcsGcdtfaoBdbalcefcsGhOawaCfhwaxhzaAaCfhxxekaxcbaiRbbgOEgzaoc;:eSgHfhraOcsGhCaOcl4hAdndnaOcs0mbarcefhoxekarhoavawaA9RcsGcdtfydbhrkdndnaCmbaocefhxxekaohxavawaO9RcsGcdtfydbhokdndnaHTmbaicefhHxekaicdfhHai8SbegscFeGhzdnascu9kmbaicofhXazcFbGhzcrhidninaH8SbbgscFbGaitazVhzascu9kmeaHcefhHaicrfgic8J9hmbkaXhHxekaHcefhHkazce4cbazceG9R7amfgmhzkdndnaAcsSmbaHhsxekaHcefhsaH8SbbgicFeGhrdnaicu9kmbaHcvfhXarcFbGhrcrhidninas8SbbgHcFbGaitarVhraHcu9kmeascefhsaicrfgic8J9hmbkaXhsxekascefhskarce4cbarceG9R7amfgmhrkdndnaCcsSmbashixekascefhias8SbbgocFeGhHdnaocu9kmbascvfhXaHcFbGhHcrhodninai8SbbgscFbGaotaHVhHascu9kmeaicefhiaocrfgoc8J9hmbkaXhixekaicefhikaHce4cbaHceG9R7amfgmhokdndnadcd9hmbabaPcetfgHaz87ebaHclfao87ebaHcdfar87ebxekabaPcdtfgHazBdbaHcwfaoBdbaHclfarBdbkcdhsavawcdtfazBdbavawcefgwcsGcdtfarBdbcihHavc;abfalcitfgXazBdlaXarBdbavawaOcz6aAcsSVfgwcsGcdtfaoBdbawaCTaCcsSVfhwalcefcsGhOkaqcefhqavc;abfaOcitfgOarBdlaOaoBdbavc;abfalasfcsGcitfgraoBdlarazBdbawcsGhwalaHfcsGhlaPcifgPae6mbkkcbc99aiaDSEhokavc;aef8Kjjjjbaok:flevu8Jjjjjbcz9Rhvc9:hodnaecvfal0mbcuhoaiRbbc;:eGc;qe9hmbav9cb83iwaicefhraialfc98fhwdnaeTmbdnadcdSmbcbhDindnaraw6mbc9:skarcefhoar8SbbglcFeGhidndnalcu9mmbaohrxekarcvfhraicFbGhicrhldninao8SbbgdcFbGaltaiVhiadcu9kmeaocefhoalcrfglc8J9hmbxdkkaocefhrkabaDcdtfaic8Etc8F91aicd47avcwfaiceGcdtVgoydbfglBdbaoalBdbaDcefgDae9hmbxdkkcbhDindnaraw6mbc9:skarcefhoar8SbbglcFeGhidndnalcu9mmbaohrxekarcvfhraicFbGhicrhldninao8SbbgdcFbGaltaiVhiadcu9kmeaocefhoalcrfglc8J9hmbxdkkaocefhrkabaDcetfaic8Etc8F91aicd47avcwfaiceGcdtVgoydbfgl87ebaoalBdbaDcefgDae9hmbkkcbc99arawSEhokaok:Lvoeue99dud99eud99dndnadcl9hmbaeTmeindndnabcdfgd8Sbb:Yab8Sbbgi:Ygl:l:tabcefgv8Sbbgo:Ygr:l:tgwJbb;:9cawawNJbbbbawawJbbbb9GgDEgq:mgkaqaicb9iEalMgwawNakaqaocb9iEarMgqaqNMM:r:vglNJbbbZJbbb:;aDEMgr:lJbbb9p9DTmbar:Ohixekcjjjj94hikadai86bbdndnaqalNJbbbZJbbb:;aqJbbbb9GEMgq:lJbbb9p9DTmbaq:Ohdxekcjjjj94hdkavad86bbdndnawalNJbbbZJbbb:;awJbbbb9GEMgw:lJbbb9p9DTmbaw:Ohdxekcjjjj94hdkabad86bbabclfhbaecufgembxdkkaeTmbindndnabclfgd8Ueb:Yab8Uebgi:Ygl:l:tabcdfgv8Uebgo:Ygr:l:tgwJb;:FSawawNJbbbbawawJbbbb9GgDEgq:mgkaqaicb9iEalMgwawNakaqaocb9iEarMgqaqNMM:r:vglNJbbbZJbbb:;aDEMgr:lJbbb9p9DTmbar:Ohixekcjjjj94hikadai87ebdndnaqalNJbbbZJbbb:;aqJbbbb9GEMgq:lJbbb9p9DTmbaq:Ohdxekcjjjj94hdkavad87ebdndnawalNJbbbZJbbb:;awJbbbb9GEMgw:lJbbb9p9DTmbaw:Ohdxekcjjjj94hdkabad87ebabcwfhbaecufgembkkk;oiliui99iue99dnaeTmbcbhiabhlindndnJ;Zl81Zalcof8UebgvciV:Y:vgoal8Ueb:YNgrJb;:FSNJbbbZJbbb:;arJbbbb9GEMgw:lJbbb9p9DTmbaw:OhDxekcjjjj94hDkalclf8Uebhqalcdf8UebhkabaiavcefciGfcetfaD87ebdndnaoak:YNgwJb;:FSNJbbbZJbbb:;awJbbbb9GEMgx:lJbbb9p9DTmbax:OhDxekcjjjj94hDkabaiavciGfgkcd7cetfaD87ebdndnaoaq:YNgoJb;:FSNJbbbZJbbb:;aoJbbbb9GEMgx:lJbbb9p9DTmbax:OhDxekcjjjj94hDkabaiavcufciGfcetfaD87ebdndnJbbjZararN:tawawN:taoaoN:tgrJbbbbarJbbbb9GE:rJb;:FSNJbbbZMgr:lJbbb9p9DTmbar:Ohvxekcjjjj94hvkabakcetfav87ebalcwfhlaiclfhiaecufgembkkk9mbdnadcd4ae2gdTmbinababydbgecwtcw91:Yaece91cjjj98Gcjjj;8if::NUdbabclfhbadcufgdmbkkk9teiucbcbydj1jjbgeabcifc98GfgbBdj1jjbdndnabZbcztgd9nmbcuhiabad9RcFFifcz4nbcuSmekaehikaik;LeeeudndnaeabVciGTmbabhixekdndnadcz9pmbabhixekabhiinaiaeydbBdbaiclfaeclfydbBdbaicwfaecwfydbBdbaicxfaecxfydbBdbaeczfheaiczfhiadc9Wfgdcs0mbkkadcl6mbinaiaeydbBdbaeclfheaiclfhiadc98fgdci0mbkkdnadTmbinaiaeRbb86bbaicefhiaecefheadcufgdmbkkabk;aeedudndnabciGTmbabhixekaecFeGc:b:c:ew2hldndnadcz9pmbabhixekabhiinaialBdbaicxfalBdbaicwfalBdbaiclfalBdbaiczfhiadc9Wfgdcs0mbkkadcl6mbinaialBdbaiclfhiadc98fgdci0mbkkdnadTmbinaiae86bbaicefhiadcufgdmbkkabkkkebcjwklzNbb",e="b9H79TebbbeKl9Gbb9Gvuuuuueu9Giuuub9Geueuikqbbebeedddilve9Weeeviebeoweuec:q:6dkr;leDo9TW9T9VV95dbH9F9F939H79T9F9J9H229F9Jt9VV7bb8A9TW79O9V9Wt9F9KW9J9V9KW9wWVtW949c919M9MWVbdY9TW79O9V9Wt9F9KW9J9V9KW69U9KW949c919M9MWVblE9TW79O9V9Wt9F9KW9J9V9KW69U9KW949tWG91W9U9JWbvL9TW79O9V9Wt9F9KW9J9V9KWS9P2tWV9p9JtboK9TW79O9V9Wt9F9KW9J9V9KWS9P2tWV9r919HtbrL9TW79O9V9Wt9F9KW9J9V9KWS9P2tWVT949Wbwl79IV9RbDq:p9sqlbzik9:evu8Jjjjjbcz9Rhbcbheincbhdcbhiinabcwfadfaicjuaead4ceGglE86bbaialfhiadcefgdcw9hmbkaec:q:yjjbfai86bbaecitc:q1jjbfab8Piw83ibaecefgecjd9hmbkk:N8JlHud97euo978Jjjjjbcj;kb9Rgv8Kjjjjbc9:hodnadcefal0mbcuhoaiRbbc:Ge9hmbavaialfgrad9Rad;8qbbcj;abad9UhlaicefhodnaeTmbadTmbalc;WFbGglcjdalcjd6EhwcbhDinawaeaD9RaDawfae6Egqcsfglc9WGgkci2hxakcethmalcl4cifcd4hPabaDad2fhsakc;ab6hzcbhHincbhOaohAdndninaraA9RaP6meavcj;cbfaOak2fhCaAaPfhocbhidnazmbarao9Rc;Gb6mbcbhlinaCalfhidndndndndnaAalco4fRbbgXciGPlbedibkaipxbbbbbbbbbbbbbbbbpklbxikaiaopbblaopbbbgQclp:meaQpmbzeHdOiAlCvXoQrLgQcdp:meaQpmbzeHdOiAlCvXoQrLpxiiiiiiiiiiiiiiiip9ogLpxiiiiiiiiiiiiiiiip8JgQp5b9cjF;8;4;W;G;ab9:9cU1:NgKcitc:q1jjbfpbibaKc:q:yjjbfpbbbgYaYpmbbbbbbbbbbbbbbbbaQp5e9cjF;8;4;W;G;ab9:9cU1:NgKcitc:q1jjbfpbibp9UpmbedilvorzHOACXQLpPaLaQp9spklbaoclfaYpQbfaKc:q:yjjbfRbbfhoxdkaiaopbbwaopbbbgQclp:meaQpmbzeHdOiAlCvXoQrLpxssssssssssssssssp9ogLpxssssssssssssssssp8JgQp5b9cjF;8;4;W;G;ab9:9cU1:NgKcitc:q1jjbfpbibaKc:q:yjjbfpbbbgYaYpmbbbbbbbbbbbbbbbbaQp5e9cjF;8;4;W;G;ab9:9cU1:NgKcitc:q1jjbfpbibp9UpmbedilvorzHOACXQLpPaLaQp9spklbaocwfaYpQbfaKc:q:yjjbfRbbfhoxekaiaopbbbpklbaoczfhokdndndndndnaXcd4ciGPlbedibkaipxbbbbbbbbbbbbbbbbpklzxikaiaopbblaopbbbgQclp:meaQpmbzeHdOiAlCvXoQrLgQcdp:meaQpmbzeHdOiAlCvXoQrLpxiiiiiiiiiiiiiiiip9ogLpxiiiiiiiiiiiiiiiip8JgQp5b9cjF;8;4;W;G;ab9:9cU1:NgKcitc:q1jjbfpbibaKc:q:yjjbfpbbbgYaYpmbbbbbbbbbbbbbbbbaQp5e9cjF;8;4;W;G;ab9:9cU1:NgKcitc:q1jjbfpbibp9UpmbedilvorzHOACXQLpPaLaQp9spklzaoclfaYpQbfaKc:q:yjjbfRbbfhoxdkaiaopbbwaopbbbgQclp:meaQpmbzeHdOiAlCvXoQrLpxssssssssssssssssp9ogLpxssssssssssssssssp8JgQp5b9cjF;8;4;W;G;ab9:9cU1:NgKcitc:q1jjbfpbibaKc:q:yjjbfpbbbgYaYpmbbbbbbbbbbbbbbbbaQp5e9cjF;8;4;W;G;ab9:9cU1:NgKcitc:q1jjbfpbibp9UpmbedilvorzHOACXQLpPaLaQp9spklzaocwfaYpQbfaKc:q:yjjbfRbbfhoxekaiaopbbbpklzaoczfhokdndndndndnaXcl4ciGPlbedibkaipxbbbbbbbbbbbbbbbbpklaxikaiaopbblaopbbbgQclp:meaQpmbzeHdOiAlCvXoQrLgQcdp:meaQpmbzeHdOiAlCvXoQrLpxiiiiiiiiiiiiiiiip9ogLpxiiiiiiiiiiiiiiiip8JgQp5b9cjF;8;4;W;G;ab9:9cU1:NgKcitc:q1jjbfpbibaKc:q:yjjbfpbbbgYaYpmbbbbbbbbbbbbbbbbaQp5e9cjF;8;4;W;G;ab9:9cU1:NgKcitc:q1jjbfpbibp9UpmbedilvorzHOACXQLpPaLaQp9spklaaoclfaYpQbfaKc:q:yjjbfRbbfhoxdkaiaopbbwaopbbbgQclp:meaQpmbzeHdOiAlCvXoQrLpxssssssssssssssssp9ogLpxssssssssssssssssp8JgQp5b9cjF;8;4;W;G;ab9:9cU1:NgKcitc:q1jjbfpbibaKc:q:yjjbfpbbbgYaYpmbbbbbbbbbbbbbbbbaQp5e9cjF;8;4;W;G;ab9:9cU1:NgKcitc:q1jjbfpbibp9UpmbedilvorzHOACXQLpPaLaQp9spklaaocwfaYpQbfaKc:q:yjjbfRbbfhoxekaiaopbbbpklaaoczfhokdndndndndnaXco4Plbedibkaipxbbbbbbbbbbbbbbbbpkl8WxikaiaopbblaopbbbgQclp:meaQpmbzeHdOiAlCvXoQrLgQcdp:meaQpmbzeHdOiAlCvXoQrLpxiiiiiiiiiiiiiiiip9ogLpxiiiiiiiiiiiiiiiip8JgQp5b9cjF;8;4;W;G;ab9:9cU1:NgXcitc:q1jjbfpbibaXc:q:yjjbfpbbbgYaYpmbbbbbbbbbbbbbbbbaQp5e9cjF;8;4;W;G;ab9:9cU1:NgXcitc:q1jjbfpbibp9UpmbedilvorzHOACXQLpPaLaQp9spkl8WaoclfaYpQbfaXc:q:yjjbfRbbfhoxdkaiaopbbwaopbbbgQclp:meaQpmbzeHdOiAlCvXoQrLpxssssssssssssssssp9ogLpxssssssssssssssssp8JgQp5b9cjF;8;4;W;G;ab9:9cU1:NgXcitc:q1jjbfpbibaXc:q:yjjbfpbbbgYaYpmbbbbbbbbbbbbbbbbaQp5e9cjF;8;4;W;G;ab9:9cU1:NgXcitc:q1jjbfpbibp9UpmbedilvorzHOACXQLpPaLaQp9spkl8WaocwfaYpQbfaXc:q:yjjbfRbbfhoxekaiaopbbbpkl8Waoczfhokalc;abfhialcjefak0meaihlarao9Rc;Fb0mbkkdnaiak9pmbaici4hlinarao9RcK6miaCaifhXdndndndndnaAaico4fRbbalcoG4ciGPlbedibkaXpxbbbbbbbbbbbbbbbbpkbbxikaXaopbblaopbbbgQclp:meaQpmbzeHdOiAlCvXoQrLgQcdp:meaQpmbzeHdOiAlCvXoQrLpxiiiiiiiiiiiiiiiip9ogLpxiiiiiiiiiiiiiiiip8JgQp5b9cjF;8;4;W;G;ab9:9cU1:NgKcitc:q1jjbfpbibaKc:q:yjjbfpbbbgYaYpmbbbbbbbbbbbbbbbbaQp5e9cjF;8;4;W;G;ab9:9cU1:NgKcitc:q1jjbfpbibp9UpmbedilvorzHOACXQLpPaLaQp9spkbbaoclfaYpQbfaKc:q:yjjbfRbbfhoxdkaXaopbbwaopbbbgQclp:meaQpmbzeHdOiAlCvXoQrLpxssssssssssssssssp9ogLpxssssssssssssssssp8JgQp5b9cjF;8;4;W;G;ab9:9cU1:NgKcitc:q1jjbfpbibaKc:q:yjjbfpbbbgYaYpmbbbbbbbbbbbbbbbbaQp5e9cjF;8;4;W;G;ab9:9cU1:NgKcitc:q1jjbfpbibp9UpmbedilvorzHOACXQLpPaLaQp9spkbbaocwfaYpQbfaKc:q:yjjbfRbbfhoxekaXaopbbbpkbbaoczfhokalcdfhlaiczfgiak6mbkkaoTmeaohAaOcefgOclSmdxbkkc9:hoxlkdnakTmbavcjdfaHfhiavaHfpbdbhYcbhXinaiavcj;cbfaXfglpblbgLcep9TaLpxeeeeeeeeeeeeeeeegQp9op9Hp9rgLalakfpblbg8Acep9Ta8AaQp9op9Hp9rg8ApmbzeHdOiAlCvXoQrLgEalamfpblbg3cep9Ta3aQp9op9Hp9rg3alaxfpblbg5cep9Ta5aQp9op9Hp9rg5pmbzeHdOiAlCvXoQrLg8EpmbezHdiOAlvCXorQLgQaQpmbedibedibedibediaYp9UgYp9AdbbaiadfglaYaQaQpmlvorlvorlvorlvorp9UgYp9AdbbaladfglaYaQaQpmwDqkwDqkwDqkwDqkp9UgYp9AdbbaladfglaYaQaQpmxmPsxmPsxmPsxmPsp9UgYp9AdbbaladfglaYaEa8EpmwDKYqk8AExm35Ps8E8FgQaQpmbedibedibedibedip9UgYp9AdbbaladfglaYaQaQpmlvorlvorlvorlvorp9UgYp9AdbbaladfglaYaQaQpmwDqkwDqkwDqkwDqkp9UgYp9AdbbaladfglaYaQaQpmxmPsxmPsxmPsxmPsp9UgYp9AdbbaladfglaYaLa8ApmwKDYq8AkEx3m5P8Es8FgLa3a5pmwKDYq8AkEx3m5P8Es8Fg8ApmbezHdiOAlvCXorQLgQaQpmbedibedibedibedip9UgYp9AdbbaladfglaYaQaQpmlvorlvorlvorlvorp9UgYp9AdbbaladfglaYaQaQpmwDqkwDqkwDqkwDqkp9UgYp9AdbbaladfglaYaQaQpmxmPsxmPsxmPsxmPsp9UgYp9AdbbaladfglaYaLa8ApmwDKYqk8AExm35Ps8E8FgQaQpmbedibedibedibedip9UgYp9AdbbaladfglaYaQaQpmlvorlvorlvorlvorp9UgYp9AdbbaladfglaYaQaQpmwDqkwDqkwDqkwDqkp9UgYp9AdbbaladfglaYaQaQpmxmPsxmPsxmPsxmPsp9UgYp9AdbbaladfhiaXczfgXak6mbkkaHclfgHad6mbkasavcjdfaqad2;8qbbavavcjdfaqcufad2fad;8qbbaqaDfgDae6mbkkcbc99arao9Radcaadca0ESEhokavcj;kbf8Kjjjjbaokwbz:bjjjbk::seHu8Jjjjjbc;ae9Rgv8Kjjjjbc9:hodnaeci9UgrcHfal0mbcuhoaiRbbgwc;WeGc;Ge9hmbawcsGgwce0mbavc;abfcFecje;8kbavcUf9cu83ibavc8Wf9cu83ibavcyf9cu83ibavcaf9cu83ibavcKf9cu83ibavczf9cu83ibav9cu83iwav9cu83ibaialfc9WfhDaicefgqarfhidnaeTmbcmcsawceSEhkcbhxcbhmcbhPcbhwcbhlindnaiaD9nmbc9:hoxikdndnaqRbbgoc;Ve0mbavc;abfalaocu7gscl4fcsGcitfgzydlhrazydbhzdnaocsGgHak9pmbavawasfcsGcdtfydbaxaHEhoaHThsdndnadcd9hmbabaPcetfgHaz87ebaHclfao87ebaHcdfar87ebxekabaPcdtfgHazBdbaHcwfaoBdbaHclfarBdbkaxasfhxcdhHavawcdtfaoBdbawasfhwcehsalhOxdkdndnaHcsSmbaHc987aHamffcefhoxekaicefhoai8SbbgHcFeGhsdndnaHcu9mmbaohixekaicvfhiascFbGhscrhHdninao8SbbgOcFbGaHtasVhsaOcu9kmeaocefhoaHcrfgHc8J9hmbxdkkaocefhikasce4cbasceG9R7amfhokdndnadcd9hmbabaPcetfgHaz87ebaHclfao87ebaHcdfar87ebxekabaPcdtfgHazBdbaHcwfaoBdbaHclfarBdbkcdhHavawcdtfaoBdbcehsawcefhwalhOaohmxekdnaocpe0mbaxcefgHavawaDaocsGfRbbgocl49RcsGcdtfydbaocz6gzEhravawao9RcsGcdtfydbaHazfgAaocsGgHEhoaHThCdndnadcd9hmbabaPcetfgHax87ebaHclfao87ebaHcdfar87ebxekabaPcdtfgHaxBdbaHcwfaoBdbaHclfarBdbkcdhsavawcdtfaxBdbavawcefgwcsGcdtfarBdbcihHavc;abfalcitfgOaxBdlaOarBdbavawazfgwcsGcdtfaoBdbalcefcsGhOawaCfhwaxhzaAaCfhxxekaxcbaiRbbgOEgzaoc;:eSgHfhraOcsGhCaOcl4hAdndnaOcs0mbarcefhoxekarhoavawaA9RcsGcdtfydbhrkdndnaCmbaocefhxxekaohxavawaO9RcsGcdtfydbhokdndnaHTmbaicefhHxekaicdfhHai8SbegscFeGhzdnascu9kmbaicofhXazcFbGhzcrhidninaH8SbbgscFbGaitazVhzascu9kmeaHcefhHaicrfgic8J9hmbkaXhHxekaHcefhHkazce4cbazceG9R7amfgmhzkdndnaAcsSmbaHhsxekaHcefhsaH8SbbgicFeGhrdnaicu9kmbaHcvfhXarcFbGhrcrhidninas8SbbgHcFbGaitarVhraHcu9kmeascefhsaicrfgic8J9hmbkaXhsxekascefhskarce4cbarceG9R7amfgmhrkdndnaCcsSmbashixekascefhias8SbbgocFeGhHdnaocu9kmbascvfhXaHcFbGhHcrhodninai8SbbgscFbGaotaHVhHascu9kmeaicefhiaocrfgoc8J9hmbkaXhixekaicefhikaHce4cbaHceG9R7amfgmhokdndnadcd9hmbabaPcetfgHaz87ebaHclfao87ebaHcdfar87ebxekabaPcdtfgHazBdbaHcwfaoBdbaHclfarBdbkcdhsavawcdtfazBdbavawcefgwcsGcdtfarBdbcihHavc;abfalcitfgXazBdlaXarBdbavawaOcz6aAcsSVfgwcsGcdtfaoBdbawaCTaCcsSVfhwalcefcsGhOkaqcefhqavc;abfaOcitfgOarBdlaOaoBdbavc;abfalasfcsGcitfgraoBdlarazBdbawcsGhwalaHfcsGhlaPcifgPae6mbkkcbc99aiaDSEhokavc;aef8Kjjjjbaok:flevu8Jjjjjbcz9Rhvc9:hodnaecvfal0mbcuhoaiRbbc;:eGc;qe9hmbav9cb83iwaicefhraialfc98fhwdnaeTmbdnadcdSmbcbhDindnaraw6mbc9:skarcefhoar8SbbglcFeGhidndnalcu9mmbaohrxekarcvfhraicFbGhicrhldninao8SbbgdcFbGaltaiVhiadcu9kmeaocefhoalcrfglc8J9hmbxdkkaocefhrkabaDcdtfaic8Etc8F91aicd47avcwfaiceGcdtVgoydbfglBdbaoalBdbaDcefgDae9hmbxdkkcbhDindnaraw6mbc9:skarcefhoar8SbbglcFeGhidndnalcu9mmbaohrxekarcvfhraicFbGhicrhldninao8SbbgdcFbGaltaiVhiadcu9kmeaocefhoalcrfglc8J9hmbxdkkaocefhrkabaDcetfaic8Etc8F91aicd47avcwfaiceGcdtVgoydbfgl87ebaoalBdbaDcefgDae9hmbkkcbc99arawSEhokaok:wPliuo97eue978Jjjjjbca9Rhiaec98Ghldndnadcl9hmbdnalTmbcbhvabhdinadadpbbbgocKp:RecKp:Sep;6egraocwp:RecKp:Sep;6earp;Geaoczp:RecKp:Sep;6egwp;Gep;Kep;LegDpxbbbbbbbbbbbbbbbbp:2egqarpxbbbjbbbjbbbjbbbjgkp9op9rp;Kegrpxbb;:9cbb;:9cbb;:9cbb;:9cararp;MeaDaDp;Meawaqawakp9op9rp;Kegrarp;Mep;Kep;Kep;Jep;Negwp;Mepxbbn0bbn0bbn0bbn0gqp;KepxFbbbFbbbFbbbFbbbp9oaopxbbbFbbbFbbbFbbbFp9op9qarawp;Meaqp;Kecwp:RepxbFbbbFbbbFbbbFbbp9op9qaDawp;Meaqp;Keczp:RepxbbFbbbFbbbFbbbFbp9op9qpkbbadczfhdavclfgval6mbkkalaeSmeaipxbbbbbbbbbbbbbbbbgqpklbaiabalcdtfgdaeciGglcdtgv;8qbbdnalTmbaiaipblbgocKp:RecKp:Sep;6egraocwp:RecKp:Sep;6earp;Geaoczp:RecKp:Sep;6egwp;Gep;Kep;LegDaqp:2egqarpxbbbjbbbjbbbjbbbjgkp9op9rp;Kegrpxbb;:9cbb;:9cbb;:9cbb;:9cararp;MeaDaDp;Meawaqawakp9op9rp;Kegrarp;Mep;Kep;Kep;Jep;Negwp;Mepxbbn0bbn0bbn0bbn0gqp;KepxFbbbFbbbFbbbFbbbp9oaopxbbbFbbbFbbbFbbbFp9op9qarawp;Meaqp;Kecwp:RepxbFbbbFbbbFbbbFbbp9op9qaDawp;Meaqp;Keczp:RepxbbFbbbFbbbFbbbFbp9op9qpklbkadaiav;8qbbskdnalTmbcbhvabhdinadczfgxaxpbbbgopxbbbbbbFFbbbbbbFFgkp9oadpbbbgDaopmbediwDqkzHOAKY8AEgwczp:Reczp:Sep;6egraDaopmlvorxmPsCXQL358E8FpxFubbFubbFubbFubbp9op;6eawczp:Sep;6egwp;Gearp;Gep;Kep;Legopxbbbbbbbbbbbbbbbbp:2egqarpxbbbjbbbjbbbjbbbjgmp9op9rp;Kegrpxb;:FSb;:FSb;:FSb;:FSararp;Meaoaop;Meawaqawamp9op9rp;Kegrarp;Mep;Kep;Kep;Jep;Negwp;Mepxbbn0bbn0bbn0bbn0gqp;KepxFFbbFFbbFFbbFFbbp9oaoawp;Meaqp;Keczp:Rep9qgoarawp;Meaqp;KepxFFbbFFbbFFbbFFbbp9ogrpmwDKYqk8AExm35Ps8E8Fp9qpkbbadaDakp9oaoarpmbezHdiOAlvCXorQLp9qpkbbadcafhdavclfgval6mbkkalaeSmbaiaeciGgvcitgdfcbcaad9R;8kbaiabalcitfglad;8qbbdnavTmbaiaipblzgopxbbbbbbFFbbbbbbFFgkp9oaipblbgDaopmbediwDqkzHOAKY8AEgwczp:Reczp:Sep;6egraDaopmlvorxmPsCXQL358E8FpxFubbFubbFubbFubbp9op;6eawczp:Sep;6egwp;Gearp;Gep;Kep;Legopxbbbbbbbbbbbbbbbbp:2egqarpxbbbjbbbjbbbjbbbjgmp9op9rp;Kegrpxb;:FSb;:FSb;:FSb;:FSararp;Meaoaop;Meawaqawamp9op9rp;Kegrarp;Mep;Kep;Kep;Jep;Negwp;Mepxbbn0bbn0bbn0bbn0gqp;KepxFFbbFFbbFFbbFFbbp9oaoawp;Meaqp;Keczp:Rep9qgoarawp;Meaqp;KepxFFbbFFbbFFbbFFbbp9ogrpmwDKYqk8AExm35Ps8E8Fp9qpklzaiaDakp9oaoarpmbezHdiOAlvCXorQLp9qpklbkalaiad;8qbbkk;4wllue97euv978Jjjjjbc8W9Rhidnaec98GglTmbcbhvabhoinaiaopbbbgraoczfgwpbbbgDpmlvorxmPsCXQL358E8Fgqczp:Segkclp:RepklbaopxbbjZbbjZbbjZbbjZpx;Zl81Z;Zl81Z;Zl81Z;Zl81Zakpxibbbibbbibbbibbbp9qp;6ep;NegkaraDpmbediwDqkzHOAKY8AEgrczp:Reczp:Sep;6ep;MegDaDp;Meakarczp:Sep;6ep;Megxaxp;Meakaqczp:Reczp:Sep;6ep;Megqaqp;Mep;Kep;Kep;Lepxbbbbbbbbbbbbbbbbp:4ep;Jepxb;:FSb;:FSb;:FSb;:FSgkp;Mepxbbn0bbn0bbn0bbn0grp;KepxFFbbFFbbFFbbFFbbgmp9oaxakp;Mearp;Keczp:Rep9qgxaDakp;Mearp;Keamp9oaqakp;Mearp;Keczp:Rep9qgkpmbezHdiOAlvCXorQLgrp5baipblbpEb:T:j83ibaocwfarp5eaipblbpEe:T:j83ibawaxakpmwDKYqk8AExm35Ps8E8Fgkp5baipblbpEd:T:j83ibaocKfakp5eaipblbpEi:T:j83ibaocafhoavclfgval6mbkkdnalaeSmbaiaeciGgvcitgofcbcaao9R;8kbaiabalcitfgwao;8qbbdnavTmbaiaipblbgraipblzgDpmlvorxmPsCXQL358E8Fgqczp:Segkclp:RepklaaipxbbjZbbjZbbjZbbjZpx;Zl81Z;Zl81Z;Zl81Z;Zl81Zakpxibbbibbbibbbibbbp9qp;6ep;NegkaraDpmbediwDqkzHOAKY8AEgrczp:Reczp:Sep;6ep;MegDaDp;Meakarczp:Sep;6ep;Megxaxp;Meakaqczp:Reczp:Sep;6ep;Megqaqp;Mep;Kep;Kep;Lepxbbbbbbbbbbbbbbbbp:4ep;Jepxb;:FSb;:FSb;:FSb;:FSgkp;Mepxbbn0bbn0bbn0bbn0grp;KepxFFbbFFbbFFbbFFbbgmp9oaxakp;Mearp;Keczp:Rep9qgxaDakp;Mearp;Keamp9oaqakp;Mearp;Keczp:Rep9qgkpmbezHdiOAlvCXorQLgrp5baipblapEb:T:j83ibaiarp5eaipblapEe:T:j83iwaiaxakpmwDKYqk8AExm35Ps8E8Fgkp5baipblapEd:T:j83izaiakp5eaipblapEi:T:j83iKkawaiao;8qbbkk:Pddiue978Jjjjjbc;ab9Rhidnadcd4ae2glc98GgvTmbcbheabhdinadadpbbbgocwp:Recwp:Sep;6eaocep:SepxbbjFbbjFbbjFbbjFp9opxbbjZbbjZbbjZbbjZp:Uep;Mepkbbadczfhdaeclfgeav6mbkkdnavalSmbaialciGgecdtgdVcbc;abad9R;8kbaiabavcdtfgvad;8qbbdnaeTmbaiaipblbgocwp:Recwp:Sep;6eaocep:SepxbbjFbbjFbbjFbbjFp9opxbbjZbbjZbbjZbbjZp:Uep;Mepklbkavaiad;8qbbkk9teiucbcbydj1jjbgeabcifc98GfgbBdj1jjbdndnabZbcztgd9nmbcuhiabad9RcFFifcz4nbcuSmekaehikaikkkebcjwklz:Dbb",t=new Uint8Array([0,97,115,109,1,0,0,0,1,4,1,96,0,0,3,3,2,0,0,5,3,1,0,1,12,1,0,10,22,2,12,0,65,0,65,0,65,0,252,10,0,0,11,7,0,65,0,253,15,26,11]),i=new Uint8Array([32,0,65,2,1,106,34,33,3,128,11,4,13,64,6,253,10,7,15,116,127,5,8,12,40,16,19,54,20,9,27,255,113,17,42,67,24,23,146,148,18,14,22,45,70,69,56,114,101,21,25,63,75,136,108,28,118,29,73,115]);if(typeof WebAssembly!="object")return{supported:!1};var a=WebAssembly.validate(t)?A(e):A(n),s,r=WebAssembly.instantiate(a,{}).then(function(d){s=d.instance,s.exports.__wasm_call_ctors()});function A(d){for(var b=new Uint8Array(d.length),E=0;E<d.length;++E){var I=d.charCodeAt(E);b[E]=I>96?I-97:I>64?I-39:I+4}for(var C=0,E=0;E<d.length;++E)b[C++]=b[E]<60?i[b[E]]:(b[E]-60)*64+b[++E];return b.buffer.slice(0,C)}function o(d,b,E,I,C,x,v){var _=d.exports.sbrk,M=I+3&-4,B=_(M*C),D=_(x.length),R=new Uint8Array(d.exports.memory.buffer);R.set(x,D);var P=b(B,I,C,D,x.length);if(P==0&&v&&v(B,M,C),E.set(R.subarray(B,B+I*C)),_(B-_(0)),P!=0)throw new Error("Malformed buffer data: "+P)}var c={NONE:"",OCTAHEDRAL:"meshopt_decodeFilterOct",QUATERNION:"meshopt_decodeFilterQuat",EXPONENTIAL:"meshopt_decodeFilterExp"},h={ATTRIBUTES:"meshopt_decodeVertexBuffer",TRIANGLES:"meshopt_decodeIndexBuffer",INDICES:"meshopt_decodeIndexSequence"},l=[],m=0;function f(d){var b={object:new Worker(d),pending:0,requests:{}};return b.object.onmessage=function(E){var I=E.data;b.pending-=I.count,b.requests[I.id][I.action](I.value),delete b.requests[I.id]},b}function u(d){for(var b="self.ready = WebAssembly.instantiate(new Uint8Array(["+new Uint8Array(a)+"]), {}).then(function(result) { result.instance.exports.__wasm_call_ctors(); return result.instance; });self.onmessage = "+g.name+";"+o.toString()+g.toString(),E=new Blob([b],{type:"text/javascript"}),I=URL.createObjectURL(E),C=l.length;C<d;++C)l[C]=f(I);for(var C=d;C<l.length;++C)l[C].object.postMessage({});l.length=d,URL.revokeObjectURL(I)}function p(d,b,E,I,C){for(var x=l[0],v=1;v<l.length;++v)l[v].pending<x.pending&&(x=l[v]);return new Promise(function(_,M){var B=new Uint8Array(E),D=++m;x.pending+=d,x.requests[D]={resolve:_,reject:M},x.object.postMessage({id:D,count:d,size:b,source:B,mode:I,filter:C},[B.buffer])})}function g(d){var b=d.data;if(!b.id)return self.close();self.ready.then(function(E){try{var I=new Uint8Array(b.count*b.size);o(E,E.exports[b.mode],I,b.count,b.size,b.source,E.exports[b.filter]),self.postMessage({id:b.id,count:b.count,action:"resolve",value:I},[I.buffer])}catch(C){self.postMessage({id:b.id,count:b.count,action:"reject",value:C})}})}return{ready:r,supported:!0,useWorkers:function(d){u(d)},decodeVertexBuffer:function(d,b,E,I,C){o(s,s.exports.meshopt_decodeVertexBuffer,d,b,E,I,s.exports[c[C]])},decodeIndexBuffer:function(d,b,E,I){o(s,s.exports.meshopt_decodeIndexBuffer,d,b,E,I)},decodeIndexSequence:function(d,b,E,I){o(s,s.exports.meshopt_decodeIndexSequence,d,b,E,I)},decodeGltfBuffer:function(d,b,E,I,C,x){o(s,s.exports[h[C]],d,b,E,I,s.exports[c[x]])},decodeGltfBufferAsync:function(d,b,E,I,C){return l.length>0?p(d,b,E,h[I],c[C]):r.then(function(){var x=new Uint8Array(d*b);return o(s,s.exports[h[I]],x,d,b,E,s.exports[c[C]]),x})}}})();var gc=(function(){var n="b9H79Tebbbe9Hk9Geueu9Geub9Gbb9Gsuuuuuuuuuuuu99uueu9Gvuuuuub9Gvuuuuue999Gquuuuuuu99uueu9Gwuuuuuu99ueu9Giuuue999Gluuuueu9GiuuueuizsdilvoirwDbqqbeqlve9Weiiviebeoweuecj:Pdkr:Tewo9TW9T9VV95dbH9F9F939H79T9F9J9H229F9Jt9VV7bbz9TW79O9V9Wt9F79P9T9W29P9M95bl8E9TW79O9V9Wt9F79P9T9W29P9M959x9Pt9OcttV9P9I91tW7bvQ9TW79O9V9Wt9F79P9T9W29P9M959q9V9P9Ut7boX9TW79O9V9Wt9F79P9T9W29P9M959t9J9H2Wbra9TW79O9V9Wt9F9V9Wt9P9T9P96W9wWVtW94SWt9J9O9sW9T9H9Wbwl79IV9RbDDwebcekdmxq;UMesdbk:kfvKue99euY99Qu8Jjjjjbc;W;qb9Rgs8Kjjjjbcbhzascxfcbc;Kbz:ljjjb8AdnabaeSmbabaeadcdtz:kjjjb8AkdnamcdGTmbalcrfci4gHcbyd;S1jjbHjjjjbbheascxfasyd2gOcdtfaeBdbasaOcefBd2aecbaHz:ljjjbhAcbhlcbhednadTmbcbhlabheadhHinaAaeydbgOci4fgCaCRbbgCceaOcrGgOtV86bbaCcu7aO4ceGalfhlaeclfheaHcufgHmbkcualcdtalcFFFFi0Ehekaecbyd;S1jjbHjjjjbbhzascxfasyd2gecdtfazBdbasaecefBd2alcd4alfhOcehHinaHgecethHaeaO6mbkcbhXcuaecdtgOaecFFFFi0Ecbyd;S1jjbHjjjjbbhHascxfasyd2gCcdtfaHBdbasaCcefBd2aHcFeaOz:ljjjbhQdnadTmbaecufhCcbhLinabaXcdtfgKydbgAc:v;t;h;Ev2hOcbhedndninaQaOaCGgOcdtfgYydbgHcuSmeazaHcdtfydbaASmdaecefgeaOfhOaeaC9nmbxdkkazaLcdtfaABdbaYaLBdbaLhHaLcefhLkaKaHBdbaXcefgXad9hmbkkaQcbyd;O1jjbH:bjjjbbasasyd2cufBd2kcualcefgecdtaecFFFFi0Ecbyd;S1jjbHjjjjbbh8Aascxfasyd2gecdtfa8ABdbasa8ABdlasaecefBd2cuadcitadcFFFFe0Ecbyd;S1jjbHjjjjbbhEascxfasyd2gecdtfaEBdbasaEBdwasaecefBd2asclfabadalcbz:cjjjbcualcdtg3alcFFFFi0Eg5cbyd;S1jjbHjjjjbbhQascxfasyd2gecdtfaQBdbasaecefBd2a5cbyd;S1jjbHjjjjbbh8Eascxfasyd2gecdtfa8EBdbasaecefBd2alcd4alfhOcehHinaHgecethHaeaO6mbkcbhLcuaecdtgOaecFFFFi0Ecbyd;S1jjbHjjjjbbhHascxfasyd2gCcdtfaHBdbasaCcefBd2aHcFeaOz:ljjjbhXdnalTmbavcd4hCaecufhHinaLhednazTmbazaLcdtfydbhekaiaeaC2cdtfgeydlgOcH4aO7c:F:b:DD2aeydbgOcH4aO7c;D;O:B8J27aeydwgecH4ae7c:3F;N8N27aHGheaLcdth8FdndndndndnazTmbaza8FfhKcbhOinaXaecdtfgYydbgAcuSmlaiazaAcdtfydbaC2cdtfaiaKydbaC2cdtfcxz:ojjjbTmiaOcefgOaefaHGheaOaH9nmbxdkkaiaLaC2cdtfhKcbhOinaXaecdtfgYydbgAcuSmiaiaAaC2cdtfaKcxz:ojjjbTmdaOcefgOaefaHGheaOaH9nmbkkcbhYkaYydbgecu9hmekaYaLBdbaLhekaQa8FfaeBdbaLcefgLal9hmbkcbhea8EhHinaHaeBdbaHclfhHalaecefge9hmbkcbheaQhHa8EhOindnaeaHydbgCSmbaOa8EaCcdtfgCydbBdbaCaeBdbkaHclfhHaOclfhOalaecefge9hmbkkcbhaaXcbyd;O1jjbH:bjjjbbasasyd2cufBd2alcbyd;S1jjbHjjjjbbhXascxfasyd2gecdtfaXBdbasaecefBd2a5cbyd;S1jjbHjjjjbbheascxfasyd2gHcdtfaeBdbasaHcefBd2a5cbyd;S1jjbHjjjjbbhHascxfasyd2gOcdtfaHBdbasaOcefBd2aecFea3z:ljjjbhhaHcFea3z:ljjjbhgdnalTmbaEcwfh8Jindna8AaagOcefgacdtfydbgCa8AaOcdtgefydbgHSmbaCaH9Rh8FaEaHcitfh3agaefh8KahaefhLcbhAindndna3aAcitfydbgYaO9hmbaLaOBdba8KaOBdbxekdna8AaYcdtg8LfgeclfydbgHaeydbgeSmbaEaecitgCfydbaOSmeaHae9Rh8Maecu7aHfhKa8JaCfhHcbheinaKaeSmeaecefheaHydbhCaHcwfhHaCaO9hmbkaea8M6mekaga8LfgeaOaYaeydbcuSEBdbaLaYaOaLydbcuSEBdbkaAcefgAa8F9hmbkkaaal9hmbkaQhHa8EhOaghCahhAcbheindndnaeaHydbgY9hmbdnaeaOydbgY9hmbaAydbhYdnaCydbgKcu9hmbaYcu9hmbaXaefcb86bbxikaXaefhLdnaeaKSmbaeaYSmbaLce86bbxikaLcl86bbxdkdnaea8EaYcdtgKfydb9hmbdnaCydbgLcuSmbaeaLSmbaAydbg8FcuSmbaea8FSmbagaKfydbg3cuSmba3aYSmbahaKfydbgKcuSmbaKaYSmbdnaQaLcdtfydbgYaQaKcdtfydb9hmbaYaQa8FcdtfydbgKSmbaKaQa3cdtfydb9hmbaXaefcd86bbxlkaXaefcl86bbxikaXaefcl86bbxdkaXaefcl86bbxekaXaefaXaYfRbb86bbkaHclfhHaOclfhOaCclfhCaAclfhAalaecefge9hmbkdnaqTmbdndnazTmbazheaQhHalhOindnaqaeydbfRbbTmbaXaHydbfcl86bbkaeclfheaHclfhHaOcufgOmbxdkkaQhealhHindnaqRbbTmbaXaeydbfcl86bbkaqcefhqaeclfheaHcufgHmbkkaQhealhOaXhHindnaXaeydbfRbbcl9hmbaHcl86bbkaeclfheaHcefhHaOcufgOmbkkamceGTmbaXhealhHindnaeRbbce9hmbaecl86bbkaecefheaHcufgHmbkkcualcx2alc;v:Q;v:Qe0Ecbyd;S1jjbHjjjjbbhaascxfasyd2gecdtfaaBdbasaecefBd2aaaialavazz:djjjbh8NdndnaDmbcbhycbh8Jxekcbh8JawhecbhHindnaeIdbJbbbb9ETmbasc;Wbfa8JcdtfaHBdba8Jcefh8JkaeclfheaDaHcefgH9hmbkcua8Jal2gecdtaecFFFFi0Ecbyd;S1jjbHjjjjbbhyascxfasyd2gecdtfayBdbasaecefBd2alTmba8JTmbarcd4hLdnazTmba8JcdthicbhYayhKinaoazaYcdtfydbaL2cdtfhAasc;WbfheaKhHa8JhOinaHaAaeydbcdtgCfIdbawaCfIdbNUdbaeclfheaHclfhHaOcufgOmbkaKaifhKaYcefgYal9hmbxdkka8JcdthicbhYayhKinaoaYaL2cdtfhAasc;WbfheaKhHa8JhOinaHaAaeydbcdtgCfIdbawaCfIdbNUdbaeclfheaHclfhHaOcufgOmbkaKaifhKaYcefgYal9hmbkkcualc8S2gHalc;D;O;f8U0EgCcbyd;S1jjbHjjjjbbheascxfasyd2gOcdtfaeBdbasaOcefBd2aecbaHz:ljjjbhqdndndndna8JTmbaCcbyd;S1jjbHjjjjbbhvascxfasyd2gecdtfavBdbcehOasaecefBd2avcbaHz:ljjjb8Acua8Jal2gecltgHaecFFFFb0Ecbyd;S1jjbHjjjjbbhrascxfasyd2gecdtfarBdbasaecefBd2arcbaHz:ljjjb8AadmexikcbhvadTmecbhrkcbhAabhHindnaaaHclfydbgYcx2fgeIdbaaaHydbgKcx2fgOIdbg8P:tgIaaaHcwfydbgLcx2fgCIdlaOIdlg8R:tg8SNaCIdba8P:tgRaeIdla8R:tg8UN:tg8Va8VNa8UaCIdwaOIdwg8W:tg8XNa8SaeIdwa8W:tg8UN:tg8Sa8SNa8UaRNa8XaIN:tgIaINMM:rgRJbbbb9ETmba8VaR:vh8VaIaR:vhIa8SaR:vh8SkaqaQaKcdtfydbc8S2fgea8SaR:rgRa8SNNg8UaeIdbMUdbaeaIaRaINg8YNg8XaeIdlMUdlaea8VaRa8VNg8ZNg80aeIdwMUdwaea8Ya8SNg8YaeIdxMUdxaea8Za8SNg81aeIdzMUdzaea8ZaINg8ZaeIdCMUdCaea8SaRa8Va8WNa8Sa8PNa8RaINMM:mg8RNg8PNg8SaeIdKMUdKaeaIa8PNgIaeId3MUd3aea8Va8PNg8VaeIdaMUdaaea8Pa8RNg8PaeId8KMUd8KaeaRaeIdyMUdyaqaQaYcdtfydbc8S2fgea8UaeIdbMUdbaea8XaeIdlMUdlaea80aeIdwMUdwaea8YaeIdxMUdxaea81aeIdzMUdzaea8ZaeIdCMUdCaea8SaeIdKMUdKaeaIaeId3MUd3aea8VaeIdaMUdaaea8PaeId8KMUd8KaeaRaeIdyMUdyaqaQaLcdtfydbc8S2fgea8UaeIdbMUdbaea8XaeIdlMUdlaea80aeIdwMUdwaea8YaeIdxMUdxaea81aeIdzMUdzaea8ZaeIdCMUdCaea8SaeIdKMUdKaeaIaeId3MUd3aea8VaeIdaMUdaaea8PaeId8KMUd8KaeaRaeIdyMUdyaHcxfhHaAcifgAad6mbkcbhiabhKinabaicdtfhYcbhHinaXaYaHc:G1jjbfydbcdtfydbgOfRbbhedndnaXaKaHfydbgCfRbbgAc99fcFeGcpe0mbaeceSmbaecd9hmekdnaAcufcFeGce0mbahaCcdtfydbaO9hmekdnaecufcFeGce0mbagaOcdtfydbaC9hmekdnaAcv2aefcj1jjbfRbbTmbaQaOcdtfydbaQaCcdtfydb0mekJbbacJbbacJbbjZaeceSEaAceSEh8ZdnaaaYaHc:K1jjbfydbcdtfydbcx2fgeIdwaaaCcx2fgAIdwg8R:tg8VaaaOcx2fgLIdwa8R:tg8Sa8SNaLIdbaAIdbg8W:tgIaINaLIdlaAIdlg8U:tgRaRNMMg8PNa8Va8SNaeIdba8W:tg80aINaRaeIdla8U:tg8YNMMg8Xa8SN:tg8Va8VNa80a8PNa8XaIN:tg8Sa8SNa8Ya8PNa8XaRN:tgIaINMM:rgRJbbbb9ETmba8VaR:vh8VaIaR:vhIa8SaR:vh8SkaqaQaCcdtfydbc8S2fgea8Sa8Za8P:rNgRa8SNNg8XaeIdbMUdbaeaIaRaINg8ZNg80aeIdlMUdlaea8VaRa8VNg8PNg8YaeIdwMUdwaea8Za8SNg8ZaeIdxMUdxaea8Pa8SNg81aeIdzMUdzaea8PaINgBaeIdCMUdCaea8SaRa8Va8RNa8Sa8WNa8UaINMM:mg8RNg8PNg8SaeIdKMUdKaeaIa8PNgIaeId3MUd3aea8Va8PNg8VaeIdaMUdaaea8Pa8RNg8PaeId8KMUd8KaeaRaeIdyMUdyaqaQaOcdtfydbc8S2fgea8XaeIdbMUdbaea80aeIdlMUdlaea8YaeIdwMUdwaea8ZaeIdxMUdxaea81aeIdzMUdzaeaBaeIdCMUdCaea8SaeIdKMUdKaeaIaeId3MUd3aea8VaeIdaMUdaaea8PaeId8KMUd8KaeaRaeIdyMUdykaHclfgHcx9hmbkaKcxfhKaicifgiad6mbkdna8JTmbcbhKinJbbbbh8WaaabaKcdtfgeclfydbgLcx2fgHIdwaaaeydbgicx2fgOIdwg8Y:tgIaINaHIdbaOIdbg81:tg8Va8VNaHIdlaOIdlgB:tgRaRNMMg8Zaaaecwfydbg8Fcx2fgeIdwa8Y:tg8PNaIaIa8PNa8VaeIdba81:tg8RNaRaeIdlaB:tg8UNMMg8SN:tJbbbbJbbjZa8Za8Pa8PNa8Ra8RNa8Ua8UNMMg80Na8Sa8SN:tg8X:va8XJbbbb9BEg8XNh83a80aINa8Pa8SN:ta8XNhUa8Za8UNaRa8SN:ta8XNh85a80aRNa8Ua8SN:ta8XNh86a8Za8RNa8Va8SN:ta8XNh87a80a8VNa8Ra8SN:ta8XNh88a8Va8UNa8RaRN:tg8Sa8SNaRa8PNa8UaIN:tg8Sa8SNaIa8RNa8Pa8VN:tg8Sa8SNMM:rJbbbZNh8Sayaia8J2g3cdtfhHaya8Fa8J2gwcdtfhOayaLa8J2g8LcdtfhCa8Y:mh89aB:mh8:a81:mhZcbhAa8JhYJbbbbh8UJbbbbh8XJbbbbh8ZJbbbbh80Jbbbbh8YJbbbbh81JbbbbhBJbbbbhnJbbbbhcinasc;WbfaAfgecwfa8SaUaCIdbaHIdbg8P:tgRNa83aOIdba8P:tg8RNMgINUdbaeclfa8Sa86aRNa85a8RNMg8VNUdbaea8Sa88aRNa87a8RNMgRNUdbaecxfa8Sa89aINa8:a8VNa8PaZaRNMMMg8PNUdba8SaIa8VNNa80Mh80a8SaIaRNNa8YMh8Ya8Sa8VaRNNa81Mh81a8Sa8Pa8PNNa8WMh8Wa8SaIa8PNNa8UMh8Ua8Sa8Va8PNNa8XMh8Xa8SaRa8PNNa8ZMh8Za8SaIaINNaBMhBa8Sa8Va8VNNanMhna8SaRaRNNacMhcaHclfhHaCclfhCaOclfhOaAczfhAaYcufgYmbkavaic8S2fgeacaeIdbMUdbaeanaeIdlMUdlaeaBaeIdwMUdwaea81aeIdxMUdxaea8YaeIdzMUdzaea80aeIdCMUdCaea8ZaeIdKMUdKaea8XaeId3MUd3aea8UaeIdaMUdaaea8WaeId8KMUd8Kaea8SaeIdyMUdyavaLc8S2fgeacaeIdbMUdbaeanaeIdlMUdlaeaBaeIdwMUdwaea81aeIdxMUdxaea8YaeIdzMUdzaea80aeIdCMUdCaea8ZaeIdKMUdKaea8XaeId3MUd3aea8UaeIdaMUdaaea8WaeId8KMUd8Kaea8SaeIdyMUdyava8Fc8S2fgeacaeIdbMUdbaeanaeIdlMUdlaeaBaeIdwMUdwaea81aeIdxMUdxaea8YaeIdzMUdzaea80aeIdCMUdCaea8ZaeIdKMUdKaea8XaeId3MUd3aea8UaeIdaMUdaaea8WaeId8KMUd8Kaea8SaeIdyMUdyara3cltfhYcbhHa8JhCinaYaHfgeasc;WbfaHfgOIdbaeIdbMUdbaeclfgAaOclfIdbaAIdbMUdbaecwfgAaOcwfIdbaAIdbMUdbaecxfgeaOcxfIdbaeIdbMUdbaHczfhHaCcufgCmbkara8LcltfhYcbhHa8JhCinaYaHfgeasc;WbfaHfgOIdbaeIdbMUdbaeclfgAaOclfIdbaAIdbMUdbaecwfgAaOcwfIdbaAIdbMUdbaecxfgeaOcxfIdbaeIdbMUdbaHczfhHaCcufgCmbkarawcltfhYcbhHa8JhCinaYaHfgeasc;WbfaHfgOIdbaeIdbMUdbaeclfgAaOclfIdbaAIdbMUdbaecwfgAaOcwfIdbaAIdbMUdbaecxfgeaOcxfIdbaeIdbMUdbaHczfhHaCcufgCmbkaKcifgKad6mbkkcbhOxekcehOcbhrkcbh8FdndnamcwGg9cmbJbbbbh8ZcbhJcbhocbhCxekcbhea5cbyd;S1jjbHjjjjbbhCascxfasyd2gHcdtfaCBdbasaHcefBd2dnalTmbaChHinaHaeBdbaHclfhHalaecefge9hmbkkdnaOmbcbhiinabaicdtfhLcbhKinaQaLaKcdtgec:G1jjbfydbcdtfydbcdtfydbhHdnaCaQaLaefydbcdtfydbgOcdtfgAydbgeaOSmbinaAaCaegOcdtfgYydbgeBdbaYhAaOae9hmbkkdnaCaHcdtfgAydbgeaHSmbinaAaCaegHcdtfgYydbgeBdbaYhAaHae9hmbkkdnaOaHSmbaCaOaHaOaH0EcdtfaOaHaOaH6EBdbkaKcefgKci9hmbkaicifgiad6mbkkcbhJdnalTmbcbhYindnaQaYcdtgefydbaY9hmbaYhHdnaCaefgKydbgeaYSmbaKhOinaOaCaegHcdtfgAydbgeBdbaAhOaHae9hmbkkaKaHBdbkaYcefgYal9hmbkcbheaQhOaChHcbhJindndnaeaOydbgA9hmbdnaeaHydbgA9hmbaHaJBdbaJcefhJxdkaHaCaAcdtfydbBdbxekaHaCaAcdtfydbBdbkaOclfhOaHclfhHalaecefge9hmbkkcuaJcltgeaJcjjjjiGEcbyd;S1jjbHjjjjbbhoascxfasyd2gHcdtfaoBdbasaHcefBd2aocbaez:ljjjbhAdnalTmbaChOaahealhYinaecwfIdbh8SaeclfIdbhIaAaOydbcltfgHaeIdbaHIdbMUdbaHclfgKaIaKIdbMUdbaHcwfgKa8SaKIdbMUdbaHcxfgHaHIdbJbbjZMUdbaOclfhOaecxfheaYcufgYmbkkdnaJTmbaAheaJhHinaecxfgOIdbh8SaOcbBdbaeaeIdbJbbbbJbbjZa8S:va8SJbbbb9BEg8SNUdbaeclfgOa8SaOIdbNUdbaecwfgOa8SaOIdbNUdbaeczfheaHcufgHmbkkdnalTmbaChOaahealhYinaAaOydbcltfgHcxfgKaecwfIdbaHcwfIdb:tg8Sa8SNaeIdbaHIdb:tg8Sa8SNaeclfIdbaHclfIdb:tg8Sa8SNMMg8SaKIdbgIaIa8S9DEUdbaOclfhOaecxfheaYcufgYmbkkdnaJmbcbhJJFFuuh8ZxekaAcxfheaAhHaJhOinaHaeIdbUdbaeczfheaHclfhHaOcufgOmbkJFFuuh8ZaAheaJhHinaeIdbg8Sa8Za8Za8S9EEh8ZaeclfheaHcufgHmbkkasydlh9ednalTmba9eclfhea9eydbhAaXhHalhYcbhOincbaeydbgKaA9RaHRbbcpeGEaOfhOaHcefhHaeclfheaKhAaYcufgYmbkaOce4h8Fkcuada8F9RcifgTcx2aTc;v:Q;v:Qe0Ecbyd;S1jjbHjjjjbbhDascxfasyd2gecdtfaDBdbasaecefBd2cuaTcdtaTcFFFFi0Ecbyd;S1jjbHjjjjbbhSascxfasyd2gecdtfaSBdbasaecefBd2a5cbyd;S1jjbHjjjjbbh8Mascxfasyd2gecdtfa8MBdbasaecefBd2alcbyd;S1jjbHjjjjbbh9hascxfasyd2gecdtfa9hBdbasaecefBd2axaxNa8NJbbjZamclGEg83a83N:vhcJbbbbhndnadak9nmbdnaTci6mba8Jclth9iaDcwfh6JbbbbhBJbbbbhninasclfabadalaQz:cjjjbabh8FcbhEcbh5inaba5cdtfh3cbheindnaQa8FaefydbgOcdtgifydbgYaQa3aec:W1jjbfydbcdtfydbgHcdtgwfydbgKSmbaXaHfRbbgLcv2aXaOfRbbgAfc;a1jjbfRbbg8AaAcv2aLfg8Lc;a1jjbfRbbg8KVcFeGTmbdnaKaY9nmba8Lcj1jjbfRbbcFeGmekaAcufhYdnaAaL9hmbaYcFeGce0mbahaifydbaH9hmekdndnaAclSmbaLcl9hmekdnaYcFeGce0mbahaifydbaH9hmdkaLcufcFeGce0mbagawfydbaO9hmekaDaEcx2fgAaHaOa8KcFeGgYEBdlaAaOaHaYEBdbaAaYa8AGcb9hBdwaEcefhEkaeclfgecx9hmbkdna5cifg5ad9pmba8Fcxfh8FaEcifaT9nmekkaETmdcbhiinJbbbbJbbjZaqaQaDaicx2fgAydlgKaAydbgYaAydwgHEgLcdtfydbc8S2fgeIdyg8S:va8SJbbbb9BEaeIdwaaaYaKaHEg8Fcx2fgHIdwgRNaeIdzaHIdbg8PNaeIdaMg8Sa8SMMaRNaeIdlaHIdlg8RNaeIdCaRNaeId3Mg8Sa8SMMa8RNaeIdba8PNaeIdxa8RNaeIdKMg8Sa8SMMa8PNaeId8KMMM:lNh80JbbbbJbbjZaqaQaYcdtfydbc8S2fgeIdyg8S:va8SJbbbb9BEaeIdwaaaKcx2fgHIdwg8VNaeIdzaHIdbg8WNaeIdaMg8Sa8SMMa8VNaeIdlaHIdlg8UNaeIdCa8VNaeId3Mg8Sa8SMMa8UNaeIdba8WNaeIdxa8UNaeIdKMg8Sa8SMMa8WNaeId8KMMM:lNh8YaAcwfh3aAclfhwdna8JTmbavaYc8S2fgOIdwa8VNaOIdza8WNaOIdaMg8Sa8SMMa8VNaOIdla8UNaOIdCa8VNaOId3Mg8Sa8SMMa8UNaOIdba8WNaOIdxa8UNaOIdKMg8Sa8SMMa8WNaOId8KMMMh8SayaKa8J2cdtfhHaraYa8J2cltfheaOIdyh8Xa8JhOinaHIdbgIaIa8XNaecxfIdba8VaecwfIdbNa8WaeIdbNa8UaeclfIdbNMMMgIaIM:tNa8SMh8SaHclfhHaeczfheaOcufgOmbkavaLc8S2fgOIdwaRNaOIdza8PNaOIdaMgIaIMMaRNaOIdla8RNaOIdCaRNaOId3MgIaIMMa8RNaOIdba8PNaOIdxa8RNaOIdKMgIaIMMa8PNaOId8KMMMhIaya8Fa8J2cdtfhHaraLa8J2cltfheaOIdyh8Wa8JhOinaHIdbg8Va8Va8WNaecxfIdbaRaecwfIdbNa8PaeIdbNa8RaeclfIdbNMMMg8Va8VM:tNaIMhIaHclfhHaeczfheaOcufgOmbka80aI:lMh80a8Ya8S:lMh8YkawaKa8Fa8Ya809FgeEBdbaAaYaLaeEBdba3a8Ya80aeEUdbaicefgiaE9hmbkasc;Wbfcbcj;qbz:ljjjb8Aa6heaEhHinasc;WbfaeydbcA4cF8FGgOcFAaOcFA6EcdtfgOaOydbcefBdbaecxfheaHcufgHmbkcbhecbhHinasc;WbfaefgOydbhAaOaHBdbaAaHfhHaeclfgecj;qb9hmbkcbhea6hHinasc;WbfaHydbcA4cF8FGgOcFAaOcFA6EcdtfgOaOydbgOcefBdbaSaOcdtfaeBdbaHcxfhHaEaecefge9hmbkadak9RgOci9Uh9kdnalTmbcbhea8MhHinaHaeBdbaHclfhHalaecefge9hmbkkcbh0a9hcbalz:ljjjbh9maOcO9Uh9na9kce4h9oasydwh9pcbh8KcbhwdninaDaSawcdtfydbcx2fg3Idwg8Sac9Emea8Ka9k9pmeJFFuuhIdna9oaE9pmbaDaSa9ocdtfydbcx2fIdwJbb;aZNhIkdna8SaI9ETmba8San9ETmba8Ka9n0mdkdna9maQa3ydlgicdtg9qfydbgAfg9rRbba9maQa3ydbgLcdtg9sfydbgHfg9tRbbVmbaXaLfRbbh9udna9eaHcdtfgeclfydbgOaeydbgeSmbaOae9RhKa9paecitfheaaaAcx2fg8Lcwfh5a8Lclfh9vaaaHcx2fg8Acwfh9wa8Aclfh9xcbhHceh8Fdnindna8MaeydbcdtfydbgOaASmba8MaeclfydbcdtfydbgYaASmbaOaYSmbaaaYcx2fgYIdbaaaOcx2fgOIdbg8V:tg8Sa9xIdbaOIdlgR:tg8WNa8AIdba8V:tg8UaYIdlaR:tgIN:tg8Pa8Sa9vIdbaR:tg8XNa8LIdba8V:tg80aIN:tgRNaIa9wIdbaOIdwg8R:tg8YNa8WaYIdwa8R:tg8VN:tg8WaIa5Idba8R:tg81Na8Xa8VN:tgINa8Va8UNa8Ya8SN:tg8Ra8Va80Na81a8SN:tg8SNMMa8Pa8PNa8Wa8WNa8Ra8RNMMaRaRNaIaINa8Sa8SNMMN:rJbbj8:N9FmdkaecwfheaHcefgHaK6h8FaKaH9hmbkka8FceGTmba9ocefh9oxeka3cwfhHdndndndna9uc9:fPdebdkaLheina8MaecdtgefaiBdba8EaefydbgeaL9hmbxikkdnagahaha9sfydbaiSEa8Ea9sfydbgLcdtfydbgecu9hmba8Ea9qfydbheka8Ma9sfaiBdbaehika8MaLcdtfaiBdbka9tce86bba9rce86bbaHIdbg8Sanana8S9DEhna0cefh0cecda9uceSEa8Kfh8KkawcefgwaE9hmbkka0TmddnalTmbcbhKcbhiindna8MaicdtgefydbgOaiSmbaQaOcdtfydbh8FdnaiaQaefydb9hg3mbaqa8Fc8S2fgeaqaic8S2fgHIdbaeIdbMUdbaeaHIdlaeIdlMUdlaeaHIdwaeIdwMUdwaeaHIdxaeIdxMUdxaeaHIdzaeIdzMUdzaeaHIdCaeIdCMUdCaeaHIdKaeIdKMUdKaeaHId3aeId3MUd3aeaHIdaaeIdaMUdaaeaHId8KaeId8KMUd8KaeaHIdyaeIdyMUdyka8JTmbavaOc8S2fgeavaic8S2gwfgHIdbaeIdbMUdbaeaHIdlaeIdlMUdlaeaHIdwaeIdwMUdwaeaHIdxaeIdxMUdxaeaHIdzaeIdzMUdzaeaHIdCaeIdCMUdCaeaHIdKaeIdKMUdKaeaHId3aeId3MUd3aeaHIdaaeIdaMUdaaeaHId8KaeId8KMUd8KaeaHIdyaeIdyMUdya9iaO2hLarhHa8JhAinaHaLfgeaHaKfgOIdbaeIdbMUdbaeclfgYaOclfIdbaYIdbMUdbaecwfgYaOcwfIdbaYIdbMUdbaecxfgeaOcxfIdbaeIdbMUdbaHczfhHaAcufgAmbka3mbJbbbbJbbjZaqawfgeIdyg8S:va8SJbbbb9BEaeIdwaaa8Fcx2fgHIdwg8SNaeIdzaHIdbgINaeIdaMg8Va8VMMa8SNaeIdlaHIdlg8VNaeIdCa8SNaeId3Mg8Sa8SMMa8VNaeIdbaINaeIdxa8VNaeIdKMg8Sa8SMMaINaeId8KMMM:lNg8SaBaBa8S9DEhBkaKa9ifhKaicefgial9hmbkcbhHahheindnaeydbgOcuSmbdnaHa8MaOcdtgAfydbgO9hmbcuhOahaAfydbgAcuSmba8MaAcdtfydbhOkaeaOBdbkaeclfhealaHcefgH9hmbkcbhHagheindnaeydbgOcuSmbdnaHa8MaOcdtgAfydbgO9hmbcuhOagaAfydbgAcuSmba8MaAcdtfydbhOkaeaOBdbkaeclfhealaHcefgH9hmbkkaBana8JEhBcbhYabhecbhKindna8MaeydbcdtfydbgHa8MaeclfydbcdtfydbgOSmbaHa8MaecwfydbcdtfydbgASmbaOaASmbabaYcdtfgLaHBdbaLcwfaABdbaLclfaOBdbaYcifhYkaecxfheaKcifgKad6mbkdndna9cTmbaYak9nmba8ZaB9FTmbcbhdabhecbhHindnaoaCaeydbgOcdtfydbcdtfIdbaB9ETmbabadcdtfgAaOBdbaAclfaeclfydbBdbaAcwfaecwfydbBdbadcifhdkaecxfheaHcifgHaY6mbkJFFuuh8ZaJTmeaoheaJhHJFFuuh8SinaeIdbgIa8Sa8SaI9EEg8Va8SaIaB9EgOEh8Sa8Va8ZaOEh8ZaeclfheaHcufgHmbxdkkaYhdkadak0mbxdkkasclfabadalaQz:cjjjbkdndnadak0mbadhOxekdna9cmbadhOxekdna8Zac9FmbadhOxekina8ZJbb;aZNg8Saca8Sac9DEh8VJbbbbh8SdnaJTmbaoheaJhHinaeIdbgIa8SaIa8V9FEa8SaIa8S9EEh8SaeclfheaHcufgHmbkkcbhOabhecbhHindnaoaCaeydbgAcdtfydbcdtfIdba8V9ETmbabaOcdtfgYaABdbaYclfaeclfydbBdbaYcwfaecwfydbBdbaOcifhOkaecxfheaHcifgHad6mbkJFFuuh8ZdnaJTmbaoheaJhHJFFuuhIinaeIdbgRaIaIaR9EEg8PaIaRa8V9EgAEhIa8Pa8ZaAEh8ZaeclfheaHcufgHmbkkdnaOad9hmbadhOxdka8Sanana8S9DEhnaOak9nmeaOhda8Zac9FmbkkdnamcjjjjlGTmbazmbaOTmbcbhQabheinaXaeydbgAfRbbc3thKaecwfgLydbhHdndnahaAcdtg8FfydbaeclfgiydbgCSmbcbhYagaCcdtfydbaA9hmekcjjjj94hYkaeaKaYVaAVBdbaXaCfRbbc3thKdndnahaCcdtfydbaHSmbcbhYagaHcdtfydbaC9hmekcjjjj94hYkaiaKaYVaCVBdbaXaHfRbbc3thYdndnahaHcdtfydbaASmbcbhCaga8FfydbaH9hmekcjjjj94hCkaLaYaCVaHVBdbaecxfheaQcifgQaO6mbkkdnazTmbaOTmbaOheinabazabydbcdtfydbBdbabclfhbaecufgembkkdnaPTmbaPa83an:rNUdbkasyd2gecdtascxffc98fhHdninaeTmeaHydbcbyd;O1jjbH:bjjjbbaHc98fhHaecufhexbkkasc;W;qbf8KjjjjbaOk;Yieouabydlhvabydbclfcbaicdtz:ljjjbhoadci9UhrdnadTmbdnalTmbaehwadhDinaoalawydbcdtfydbcdtfgqaqydbcefBdbawclfhwaDcufgDmbxdkkaehwadhDinaoawydbcdtfgqaqydbcefBdbawclfhwaDcufgDmbkkdnaiTmbcbhDaohwinawydbhqawaDBdbawclfhwaqaDfhDaicufgimbkkdnadci6mbinaecwfydbhwaeclfydbhDaeydbhidnalTmbalawcdtfydbhwalaDcdtfydbhDalaicdtfydbhikavaoaicdtfgqydbcitfaDBdbavaqydbcitfawBdlaqaqydbcefBdbavaoaDcdtfgqydbcitfawBdbavaqydbcitfaiBdlaqaqydbcefBdbavaoawcdtfgwydbcitfaiBdbavawydbcitfaDBdlawawydbcefBdbaecxfhearcufgrmbkkabydbcbBdbk;Podvuv998Jjjjjbca9RgvcFFF;7rBd3av9cFFF;7;3FF:;Fb83dCavcFFF97Bdzav9cFFF;7FFF:;u83dwdnadTmbaicd4hodnabmbdnalTmbcbhrinaealarcdtfydbao2cdtfhwcbhiinavcCfaifgDawaifIdbgqaDIdbgkakaq9EEUdbavcwfaifgDaqaDIdbgkakaq9DEUdbaiclfgicx9hmbkarcefgrad9hmbxikkaocdthrcbhwincbhiinavcCfaifgDaeaifIdbgqaDIdbgkakaq9EEUdbavcwfaifgDaqaDIdbgkakaq9DEUdbaiclfgicx9hmbkaearfheawcefgwad9hmbxdkkdnalTmbcbhrinabarcx2fgiaealarcdtfydbao2cdtfgwIdbUdbaiawIdlUdlaiawIdwUdwcbhiinavcCfaifgDawaifIdbgqaDIdbgkakaq9EEUdbavcwfaifgDaqaDIdbgkakaq9DEUdbaiclfgicx9hmbkarcefgrad9hmbxdkkaocdthlcbhraehwinabarcx2fgiaearao2cdtfgDIdbUdbaiaDIdlUdlaiaDIdwUdwcbhiinavcCfaifgDawaifIdbgqaDIdbgkakaq9EEUdbavcwfaifgDaqaDIdbgkakaq9DEUdbaiclfgicx9hmbkawalfhwarcefgrad9hmbkkJbbbbavIdwavIdCgk:tgqaqJbbbb9DEgqavIdxavIdKgx:tgmamaq9DEgqavIdzavId3gm:tgPaPaq9DEhPdnabTmbadTmbJbbbbJbbjZaP:vaPJbbbb9BEhqinabaqabIdbak:tNUdbabclfgvaqavIdbax:tNUdbabcwfgvaqavIdbam:tNUdbabcxfhbadcufgdmbkkaPk8MbabaeadaialavcbcbcbcbcbaoarawaDz:bjjjbk8MbabaeadaialavaoarawaDaqakaxamaPz:bjjjbk:nCoDud99rue99lul998Jjjjjbc;Wb9Rgw8KjjjjbdndnarmbcbhDxekawcxfcbc;Kbz:ljjjb8Aawcuadcx2adc;v:Q;v:Qe0Ecbyd;S1jjbHjjjjbbgqBdxawceBd2aqaeadaicbz:djjjb8AawcuadcdtadcFFFFi0Egkcbyd;S1jjbHjjjjbbgxBdzawcdBd2adcd4adfhmceheinaegicetheaiam6mbkcbhPawcuaicdtgsaicFFFFi0Ecbyd;S1jjbHjjjjbbgzBdCawciBd2dndnar:ZgH:rJbbbZMgO:lJbbb9p9DTmbaO:Ohexekcjjjj94hekaicufhAc:bwhmcbhCadhXcbhQinaChLaeamgKcufaeaK9iEaPgDcefaeaD9kEhYdndnadTmbaYcuf:YhOaqhiaxheadhmindndnaiIdbaONJbbbZMg8A:lJbbb9p9DTmba8A:OhCxekcjjjj94hCkaCcCthCdndnaiclfIdbaONJbbbZMg8A:lJbbb9p9DTmba8A:OhExekcjjjj94hEkaEcqtaCVhCdndnaicwfIdbaONJbbbZMg8A:lJbbb9p9DTmba8A:OhExekcjjjj94hEkaeaCaEVBdbaicxfhiaeclfheamcufgmmbkazcFeasz:ljjjbh3cbh5cbh8Eindna3axa8EcdtfydbgCcm4aC7c:v;t;h;Ev2gics4ai7aAGgmcdtfgEydbgecuSmbaeaCSmbcehiina3amaifaAGgmcdtfgEydbgecuSmeaicefhiaeaC9hmbkkaEaCBdba5aecuSfh5a8Ecefg8Ead9hmbxdkkazcFeasz:ljjjb8Acbh5kaDaYa5ar0giEhPaLa5aiEhCdna5arSmbaYaKaiEgmaP9Rcd9imbdndnaQcl0mbdnaX:ZgOaL:Zg8A:taY:Yg8FaD:Y:tgaa8FaK:Y:tgha5:ZggaH:tNNNaOaH:tahNa8Aag:tNa8AaH:taaNagaO:tNM:va8FMJbbbZMgO:lJbbb9p9DTmbaO:Ohexdkcjjjj94hexekaPamfcd9Theka5aXaiEhXaQcefgQcs9hmekkdndnaCmbcihicbhDxekcbhiawakcbyd;S1jjbHjjjjbbg8EBdKawclBd2aPcuf:Yh8AdndnadTmbaqhiaxheadhmindndnaiIdba8ANJbbbZMgO:lJbbb9p9DTmbaO:OhCxekcjjjj94hCkaCcCthCdndnaiclfIdba8ANJbbbZMgO:lJbbb9p9DTmbaO:OhExekcjjjj94hEkaEcqtaCVhCdndnaicwfIdba8ANJbbbZMgO:lJbbb9p9DTmbaO:OhExekcjjjj94hEkaeaCaEVBdbaicxfhiaeclfheamcufgmmbkazcFeasz:ljjjbh3cbhDcbh5inaxa5cdtgYfydbgCcm4aC7c:v;t;h;Ev2gics4ai7hecbhidndnina3aeaAGgmcdtfgEydbgecuSmednaxaecdtgEfydbaCSmbaicefgiamfheaiaA9nmekka8EaEfydbhixekaEa5BdbaDhiaDcefhDka8EaYfaiBdba5cefg5ad9hmbkcuaDc32giaDc;j:KM;jb0EhexekazcFeasz:ljjjb8AcbhDcbhekawaecbyd;S1jjbHjjjjbbgeBd3awcvBd2aecbaiz:ljjjbhEavcd4hxdnadTmbdnalTmbaxcdth3a8EhCalheaqhmadhAinaEaCydbc32fgiamIdbaiIdbMUdbaiamclfIdbaiIdlMUdlaiamcwfIdbaiIdwMUdwaiaeIdbaiIdxMUdxaiaeclfIdbaiIdzMUdzaiaecwfIdbaiIdCMUdCaiaiIdKJbbjZMUdKaCclfhCaea3fheamcxfhmaAcufgAmbxdkka8EhmaqheadhCinaEamydbc32fgiaeIdbaiIdbMUdbaiaeclfIdbaiIdlMUdlaiaecwfIdbaiIdwMUdwaiaiIdxJbbbbMUdxaiaiIdzJbbbbMUdzaiaiIdCJbbbbMUdCaiaiIdKJbbjZMUdKamclfhmaecxfheaCcufgCmbkkdnaDTmbaEhiaDheinaiaiIdbJbbbbJbbjZaicKfIdbgO:vaOJbbbb9BEgONUdbaiclfgmaOamIdbNUdbaicwfgmaOamIdbNUdbaicxfgmaOamIdbNUdbaiczfgmaOamIdbNUdbaicCfgmaOamIdbNUdbaic3fhiaecufgembkkcbhCawcuaDcdtgYaDcFFFFi0Egicbyd;S1jjbHjjjjbbgeBdaawcoBd2awaicbyd;S1jjbHjjjjbbg3Bd8KaecFeaYz:ljjjbh5dnadTmbJbbjZJbbjZa8A:vaPceSEaoNgOaONh8Aaxcdthxalheina8Aaec;C1jjbalEgmIdwaEa8EydbgAc32fgiIdC:tgOaONamIdbaiIdx:tgOaONamIdlaiIdz:tgOaONMMNaqcwfIdbaiIdw:tgOaONaqIdbaiIdb:tgOaONaqclfIdbaiIdl:tgOaONMMMhOdndna5aAcdtgifgmydbcuSmba3aifIdbaO9ETmekamaCBdba3aifaOUdbka8Eclfh8EaeaxfheaqcxfhqadaCcefgC9hmbkkaba5aYz:kjjjb8AcrhikaicdthiinaiTmeaic98fgiawcxffydbcbyd;O1jjbH:bjjjbbxbkkawc;Wbf8KjjjjbaDk:Odieui99iu8Jjjjjbca9RgicFFF;7rBd3ai9cFFF;7;3FF:;Fb83dCaicFFF97Bdzai9cFFF;7FFF:;u83dwdndnaembJbbjFhlJbbjFhvJbbjFhoxekadcd4cdthrcbhwincbhdinaicCfadfgDabadfIdbglaDIdbgvaval9EEUdbaicwfadfgDalaDIdbgvaval9DEUdbadclfgdcx9hmbkabarfhbawcefgwae9hmbkaiIdzaiId3:thoaiIdxaiIdK:thvaiIdwaiIdC:thlkJbbbbalalJbbbb9DEglavaval9DEglaoaoal9DEk9DeeuabcFeaicdtz:ljjjbhlcbhbdnadTmbindnalaeydbcdtfgiydbcu9hmbaiabBdbabcefhbkaeclfheadcufgdmbkkabk9teiucbcbyd;W1jjbgeabcifc98GfgbBd;W1jjbdndnabZbcztgd9nmbcuhiabad9RcFFifcz4nbcuSmekaehikaik;LeeeudndnaeabVciGTmbabhixekdndnadcz9pmbabhixekabhiinaiaeydbBdbaiclfaeclfydbBdbaicwfaecwfydbBdbaicxfaecxfydbBdbaeczfheaiczfhiadc9Wfgdcs0mbkkadcl6mbinaiaeydbBdbaeclfheaiclfhiadc98fgdci0mbkkdnadTmbinaiaeRbb86bbaicefhiaecefheadcufgdmbkkabk;aeedudndnabciGTmbabhixekaecFeGc:b:c:ew2hldndnadcz9pmbabhixekabhiinaialBdbaicxfalBdbaicwfalBdbaiclfalBdbaiczfhiadc9Wfgdcs0mbkkadcl6mbinaialBdbaiclfhiadc98fgdci0mbkkdnadTmbinaiae86bbaicefhiadcufgdmbkkabk9teiucbcbyd;W1jjbgeabcrfc94GfgbBd;W1jjbdndnabZbcztgd9nmbcuhiabad9RcFFifcz4nbcuSmekaehikaik9:eiuZbhedndncbyd;W1jjbgdaecztgi9nmbcuheadai9RcFFifcz4nbcuSmekadhekcbabae9Rcifc98Gcbyd;W1jjbfgdBd;W1jjbdnadZbcztge9nmbadae9RcFFifcz4nb8Akk6eiucbhidnadTmbdninabRbbglaeRbbgv9hmeaecefheabcefhbadcufgdmbxdkkalav9Rhikaikk:bedbcjwk9Oeeebeebebbeeebebbbbbebebbbbbbbbbebbbdbbbbbbbebbbebbbdbbbbbbbbbbbeeeeebebbebbebebbbeebbbbbbbbbbbbbbbbbbbbbc;OwkxebbbdbbbjNbb",e=new Uint8Array([32,0,65,2,1,106,34,33,3,128,11,4,13,64,6,253,10,7,15,116,127,5,8,12,40,16,19,54,20,9,27,255,113,17,42,67,24,23,146,148,18,14,22,45,70,69,56,114,101,21,25,63,75,136,108,28,118,29,73,115]);if(typeof WebAssembly!="object")return{supported:!1};var t,i=WebAssembly.instantiate(a(n),{}).then(function(u){t=u.instance,t.exports.__wasm_call_ctors()});function a(u){for(var p=new Uint8Array(u.length),g=0;g<u.length;++g){var d=u.charCodeAt(g);p[g]=d>96?d-97:d>64?d-39:d+4}for(var b=0,g=0;g<u.length;++g)p[b++]=p[g]<60?e[p[g]]:(p[g]-60)*64+p[++g];return p.buffer.slice(0,b)}function s(u){if(!u)throw new Error("Assertion failed")}function r(u){return new Uint8Array(u.buffer,u.byteOffset,u.byteLength)}function A(u,p,g){var d=t.exports.sbrk,b=d(p.length*4),E=d(g*4),I=new Uint8Array(t.exports.memory.buffer),C=r(p);I.set(C,b);var x=u(E,b,p.length,g);I=new Uint8Array(t.exports.memory.buffer);var v=new Uint32Array(g);new Uint8Array(v.buffer).set(I.subarray(E,E+g*4)),C.set(I.subarray(b,b+p.length*4)),d(b-d(0));for(var _=0;_<p.length;++_)p[_]=v[p[_]];return[v,x]}function o(u){for(var p=0,g=0;g<u.length;++g){var d=u[g];p=p<d?d:p}return p}function c(u,p,g,d,b,E,I,C,x){var v=t.exports.sbrk,_=v(4),M=v(g*4),B=v(b*E),D=v(g*4),R=new Uint8Array(t.exports.memory.buffer);R.set(r(d),B),R.set(r(p),D);var P=u(M,D,g,B,b,E,I,C,x,_);R=new Uint8Array(t.exports.memory.buffer);var G=new Uint32Array(P);r(G).set(R.subarray(M,M+P*4));var O=new Float32Array(1);return r(O).set(R.subarray(_,_+4)),v(_-v(0)),[G,O[0]]}function h(u,p,g,d,b,E,I,C,x,v,_,M,B){var D=t.exports.sbrk,R=D(4),P=D(g*4),G=D(b*E),O=D(b*C),k=D(x.length*4),K=D(g*4),H=v?D(b):0,ee=new Uint8Array(t.exports.memory.buffer);ee.set(r(d),G),ee.set(r(I),O),ee.set(r(x),k),ee.set(r(p),K),v&&ee.set(r(v),H);var oe=u(P,K,g,G,b,E,O,C,k,x.length,H,_,M,B,R);ee=new Uint8Array(t.exports.memory.buffer);var le=new Uint32Array(oe);r(le).set(ee.subarray(P,P+oe*4));var Ee=new Float32Array(1);return r(Ee).set(ee.subarray(R,R+4)),D(R-D(0)),[le,Ee[0]]}function l(u,p,g,d){var b=t.exports.sbrk,E=b(g*d),I=new Uint8Array(t.exports.memory.buffer);I.set(r(p),E);var C=u(E,g,d);return b(E-b(0)),C}function m(u,p,g,d,b,E,I,C){var x=t.exports.sbrk,v=x(C*4),_=x(g*d),M=x(g*E),B=new Uint8Array(t.exports.memory.buffer);B.set(r(p),_),b&&B.set(r(b),M);var D=u(v,_,g,d,M,E,I,C);B=new Uint8Array(t.exports.memory.buffer);var R=new Uint32Array(D);return r(R).set(B.subarray(v,v+D*4)),x(v-x(0)),R}var f={LockBorder:1,Sparse:2,ErrorAbsolute:4,Prune:8,_InternalDebug:1<<30};return{ready:i,supported:!0,useExperimentalFeatures:!1,compactMesh:function(u){s(u instanceof Uint32Array||u instanceof Int32Array||u instanceof Uint16Array||u instanceof Int16Array),s(u.length%3==0);var p=u.BYTES_PER_ELEMENT==4?u:new Uint32Array(u);return A(t.exports.meshopt_optimizeVertexFetchRemap,p,o(u)+1)},simplify:function(u,p,g,d,b,E){s(u instanceof Uint32Array||u instanceof Int32Array||u instanceof Uint16Array||u instanceof Int16Array),s(u.length%3==0),s(p instanceof Float32Array),s(p.length%g==0),s(g>=3),s(d>=0&&d<=u.length),s(d%3==0),s(b>=0);for(var I=0,C=0;C<(E?E.length:0);++C)s(E[C]in f),s(this.useExperimentalFeatures||E[C]!="Prune"),I|=f[E[C]];var x=u.BYTES_PER_ELEMENT==4?u:new Uint32Array(u),v=c(t.exports.meshopt_simplify,x,u.length,p,p.length/g,g*4,d,b,I);return v[0]=u instanceof Uint32Array?v[0]:new u.constructor(v[0]),v},simplifyWithAttributes:function(u,p,g,d,b,E,I,C,x,v){s(this.useExperimentalFeatures),s(u instanceof Uint32Array||u instanceof Int32Array||u instanceof Uint16Array||u instanceof Int16Array),s(u.length%3==0),s(p instanceof Float32Array),s(p.length%g==0),s(g>=3),s(d instanceof Float32Array),s(d.length%b==0),s(b>=0),s(I==null||I instanceof Uint8Array),s(I==null||I.length==p.length/g),s(C>=0&&C<=u.length),s(C%3==0),s(x>=0),s(Array.isArray(E)),s(b>=E.length),s(E.length<=32);for(var _=0;_<E.length;++_)s(E[_]>=0);for(var M=0,_=0;_<(v?v.length:0);++_)s(v[_]in f),M|=f[v[_]];var B=u.BYTES_PER_ELEMENT==4?u:new Uint32Array(u),D=h(t.exports.meshopt_simplifyWithAttributes,B,u.length,p,p.length/g,g*4,d,b*4,new Float32Array(E),I?new Uint8Array(I):null,C,x,M);return D[0]=u instanceof Uint32Array?D[0]:new u.constructor(D[0]),D},getScale:function(u,p){return s(u instanceof Float32Array),s(u.length%p==0),s(p>=3),l(t.exports.meshopt_simplifyScale,u,u.length/p,p*4)},simplifyPoints:function(u,p,g,d,b,E){return s(this.useExperimentalFeatures),s(u instanceof Float32Array),s(u.length%p==0),s(p>=3),s(g>=0&&g<=u.length/p),d?(s(d instanceof Float32Array),s(d.length%b==0),s(b>=3),s(u.length/p==d.length/b),m(t.exports.meshopt_simplifyPoints,u,u.length/p,p*4,d,b*4,E,g)):m(t.exports.meshopt_simplifyPoints,u,u.length/p,p*4,void 0,0,0,g)}}})();var WC=(function(){var n="b9H79Tebbbefx9Geueu9Geub9Gbb9Giuuueu9Gkuuuuuuuuuu99eu9Gvuuuuueu9Gkuuuuuuuuu9999eu9Gruuuuuuub9Gkuuuuuuuuuuueu9Gouuuuuub9Giuuub9GluuuubiOHdilvorwDqrkbiibeilve9Weiiviebeoweuec:q:Odkr:Yewo9TW9T9VV95dbH9F9F939H79T9F9J9H229F9Jt9VV7bb8A9TW79O9V9Wt9F9I919P29K9nW79O2Wt79c9V919U9KbeX9TW79O9V9Wt9F9I919P29K9nW79O2Wt7bd39TW79O9V9Wt9F9J9V9T9W91tWJ2917tWV9c9V919U9K7br39TW79O9V9Wt9F9J9V9T9W91tW9nW79O2Wt9c9V919U9K7bDL9TW79O9V9Wt9F9V9Wt9P9T9P96W9nW79O2Wtbql79IV9RbkDwebcekdsPq;L9kHdbkIbabaec9:fgefcufae9Ugeabci9Uadfcufad9Ugbaeab0Ek:oAlPue99eux998Jjjjjbc:We9Rgk8Kjjjjbakc;mbfcbc;Kbz:njjjb8AakcuaocdtgxaocFFFFi0Egmcbyd:e1jjbHjjjjbbgPBd9makceBd:SeakaPBdnakamcbyd:e1jjbHjjjjbbgsBd9qakcdBd:SeakasBd9eakcualcdtalcFFFFi0Ecbyd:e1jjbHjjjjbbgzBd9uakazBd9iakciBd:SeaPcbaxz:njjjbhHalci9UhOdnalTmbaihPalhAinaHaPydbcdtfgCaCydbcefBdbaPclfhPaAcufgAmbkkdnaoTmbcbhPashAaHhCaohXinaAaPBdbaAclfhAaCydbaPfhPaCclfhCaXcufgXmbkkdnalci6mbcbhPaihAinaAcwfydbhCaAclfydbhXasaAydbcdtfgQaQydbgQcefBdbazaQcdtfaPBdbasaXcdtfgXaXydbgXcefBdbazaXcdtfaPBdbasaCcdtfgCaCydbgCcefBdbazaCcdtfaPBdbaAcxfhAaOaPcefgP9hmbkkdnaoTmbaHhAashPaohCinaPaPydbaAydb9RBdbaAclfhAaPclfhPaCcufgCmbkkakamcbyd:e1jjbHjjjjbbgPBd9yakclBd:SeaPaHaxz:mjjjbhmakaOcbyd:e1jjbHjjjjbbgPBd9CakcvBd:SeaPcbaOz:njjjbhLakcuaOcK2alcjjjjd0Ecbyd:e1jjbHjjjjbbgKBd9GakcoBd:SeJbbbbhYdnalci6g8Ambarcd4hxaihAaKhPaOhrJbbbbhEinavaAclfydbax2cdtfgCIdlh3avaAydbax2cdtfgXIdlhYavaAcwfydbax2cdtfgQIdlh5aCIdwh8EaXIdwh8FaQIdwhaaPaCIdbghaXIdbggMaQIdbg8JMJbbnn:vUdbaPclfaXIdlaCIdlMaQIdlMJbbnn:vUdbaQIdwh8KaCIdwh8LaXIdwh8MaPcxfa3aY:tg3aaa8F:tgaNa5aY:tg5a8Ea8F:tg8EN:tgYJbbbbJbbjZahag:tgha5Na8Jag:tgga3N:tg8Fa8FNaYaYNa8EagNaaahN:tgYaYNMM:rgg:vagJbbbb9BEg3NUdbaPczfaYa3NUdbaPcCfa8Fa3NUdbaPcwfa8Ka8Ma8LMMJbbnn:vUdbaEagMhEaAcxfhAaPcKfhParcufgrmbkaEaO:Z:vJbbbZNhYkakcuaOcdtalcFFFF970Ecbyd:e1jjbHjjjjbbgCBd9KakcrBd:SeaYaD:ZN:rhYdna8AmbcbhPaChAinaAaPBdbaAclfhAaOaPcefgP9hmbkkaYJbbbZNh8MakcuaOcltalcFFFFd0Ecbyd:e1jjbHjjjjbbg8ABd9OakcwBd:Secba8AaKaCaOz:djjjb8Aakaocbyd:e1jjbHjjjjbbgPBd2aPcFeaoz:njjjbhrakc8Wfcwf9cb83ibak9cb83i8WcbhPJbbbbhEJbbbbh5Jbbbbh8EJbbbbhYJbbbbh8FJbbbbhgcbhlinJbbbbh3dnaPTmbJbbjZaP:Z:vh3kaka8Ea3NgaUdaaka5a3NghUd3akaEa3Ng8JUdKJbbbbh3dnagagNaYaYNa8Fa8FNMMg8KJbbbb9BmbJbbjZa8K:r:vh3kakaga3NUd8Saka8Fa3NUdyakaYa3NUd8Kdndndnakyd8WgQakydUgAakcKfaeaiakc;abfaKamara8Maqz:ejjjbgCcuSmbdnaPaD9pmbaAaraiaCcx2fgXydbfRbbcFeSfaraXclfydbfRbbcFeSfaraXcwfydbfRbbcFeSfaw9nmdkaQaAcbaeaiakc;abfaKamara8MJbbbbz:ejjjbgCcu9hmekakaaUdCakahUdzaka8JUdxakcuBdwakcFFF;7rBdla8AcbaKaLakcxfakcwfakclfz:fjjjbakydwgCcuSmekdnakc8WfaiaCcx2fgOydbgPaOclfydbgAaOcwfydbgXarabaeadalawaDz:gjjjbTmbalcefhlJbbbbhEJbbbbh5Jbbbbh8EJbbbbhYJbbbbh8FJbbbbhgkamaPcdtfgPaPydbcufBdbamaAcdtfgPaPydbcufBdbamaXcdtfgPaPydbcufBdbcbhXinazasaOaXcdtfydbcdtgAfydbcdtfgxhPaHaAfgvydbgQhAdnaQTmbdninaPydbaCSmeaPclfhPaAcufgATmdxbkkaPaxaQcdtfc98fydbBdbavavydbcufBdbkaXcefgXci9hmbkaKaCcK2fgPIdbh3aPIdlhaaPIdwhhaPIdxh8JaPIdzh8KaPIdCh8LaLaCfce86bbaga8LMhga8Fa8KMh8FaYa8JMhYa8EahMh8Ea5aaMh5aEa3MhEakyd88hPxekkdnaPTmbdnakyd80gAaPci2fgCciGTmbadaCfcbaPaAcu7fciGcefz:njjjb8AkabalcltfgPak8Pi8W83dbaPcwfakc8Wfcwf8Pib83dbalcefhlkcahPdninaPc98Smeakc;mbfaPfydbcbydj1jjbH:bjjjbbaPc98fhPxbkkakc:Wef8Kjjjjbalk;3vivuv99lu8Jjjjjbca9Rgv8Kjjjjbdndnalcw0mbaiydbhoaeabcitfgralcdtcufBdlaraoBdbdnalcd6mbaiclfhoalcufhwarcxfhrinaoydbhDarcuBdbarc98faDBdbarcwfhraoclfhoawcufgwmbkkalabfhrxekcbhDavczfcwfcbBdbav9cb83izavcwfcbBdbav9cb83ibJbbjZhqJbbjZhkinadaiaDcdtfydbcK2fhwcbhrinavczfarfgoawarfIdbgxaoIdbgm:tgPakNamMgmUdbavarfgoaPaxam:tNaoIdbMUdbarclfgrcx9hmbkJbbjZaqJbbjZMgq:vhkaDcefgDal9hmbkcbhoadcbcecdavIdlgxavIdwgm9GEgravIdbgPam9GEaraPax9GEgscdtgrfhzavczfarfIdbhxaihralhwinaiaocdtfgDydbhHaDarydbgOBdbaraHBdbarclfhraoazaOcK2fIdbax9Dfhoawcufgwmbkaeabcitfhrdndnaocv6mbaoalc98f6mekaraiydbBdbaralcdtcufBdlaiclfhoalcufhwarcxfhrinaoydbhDarcuBdbarc98faDBdbarcwfhraoclfhoawcufgwmbkalabfhrxekaraxUdbaeabcitfgrarydlc98GasVBdlabcefaeadaiaoz:djjjbhwararydlciGawabcu7fcdtVBdlawaeadaiaocdtfalao9Rz:djjjbhrkavcaf8Kjjjjbark;Bloeue99vue99Due99dndnaembcuhkxekJbbjZaq:thxaiabcdtfhmavydbhPavydlhsavydwhzcbhHJFFuuhOcvhbcuhkindnaPamaHcdtfydbcdtgvfydbgATmbazasavfydbcdtfhiindndnawalaiydbgCcx2fgvclfydbgXfRbbcFeSawavydbgQfRbbcFeSfawavcwfydbgLfRbbcFeSfgKmbcbhvxekcehvaraQcdtfydbgYceSmbcehvaraXcdtfydbg8AceSmbcehvaraLcdtfydbgEceSmbdna8AcdSaYcdSfaEcdSfcd6mbaKcefhvxekaKcdfhvkdnavab9kmbdndnadTmbaoaCcK2fgQIdwadIdw:tg3a3NaQIdbadIdb:tg3a3NaQIdladIdl:tg3a3NMM:raD:vaxNJbbjZMJ9VO:d86JbbjZaQIdCadIdCNaQIdxadIdxNaQIdzadIdzNMMaqN:tg3a3J9VO:d869DENh3xekaraQcdtfydbaraXcdtfydbfaraLcdtfydbfc99f:Zh3kaCakavab6a3aO9DVgQEhkavabaQEhba3aOaQEhOkaiclfhiaAcufgAmbkkaHcefgHae9hmbkkakk;bddlue99dndndnabaecitfgrydlgwciGgDci9hmbarclfhqxekinabcbawcd4gwalaDcdtfIdbabaecitfIdb:tgkJbbbb9FEgDaecefgefadaialavaoz:fjjjbak:laoIdb9FTmdabaDaw7aefgecitfgrydlgwciGgDci9hmbkarclfhqkabaecitfhecuhbindnaiaeydbgDfRbbmbadaDcK2fgrIdwalIdw:tgkakNarIdbalIdb:tgkakNarIdlalIdl:tgkakNMM:rgkaoIdb9DTmbaoakUdbavaDBdbaqydbhwkaecwfheabcefgbawcd46mbkkk;yleoudnaladfgkRbbcFeSalaefgxRbbgmcFeSfabydwgPfalaifgsRbbcFeSfaD0abydxaq9pVgzce9hmbavawcltfgmab8Pdb83dbamcwfabcwfgm8Pdb83dbdndnamydbmbcbhqxekcbhDaohminalamabydbcdtfydbfcFe86bbamclfhmaDcefgDabydwgq6mbkkdnabydxglci2gDabydlgmfgPciGTmbaraPfcbalamcu7fciGcefz:njjjb8Aabydxci2hDabydlhmabydwhqkab9cb83dwababydbaqfBdbabaDcifc98GamfBdlaxRbbhmcbhPkdnamcFeGcFe9hmbaxaP86bbababydwgmcefBdwaoabydbcdtfamcdtfaeBdbkdnakRbbcFe9hmbakabydw86bbababydwgmcefBdwaoabydbcdtfamcdtfadBdbkdnasRbbcFe9hmbasabydw86bbababydwgmcefBdwaoabydbcdtfamcdtfaiBdbkarabydlfabydxci2faxRbb86bbarabydlfabydxci2fcefakRbb86bbarabydlfabydxci2fcdfasRbb86bbababydxcefBdxazk;Ckovud99euv99eul998Jjjjjbc:G;ae9Rgo8KjjjjbdndnadTmbavcd4hrcbhwcbhDindnaiaeclfydbar2cdtfgvIdbaiaeydbar2cdtfgqIdbgk:tgxaiaecwfydbar2cdtfgmIdlaqIdlgP:tgsNamIdbak:tgzavIdlaP:tgPN:tgkakNaPamIdwaqIdwgH:tgONasavIdwaH:tgHN:tgPaPNaHazNaOaxN:tgxaxNMM:rgsJbbbb9Bmbaoc:G:qefawcx2fgAakas:vUdwaAaxas:vUdlaAaPas:vUdbaocafawc8K2fgAaq8Pdb83dbaAav8Pdb83dxaAam8Pdb83dKaAcwfaqcwfydbBdbaAcCfavcwfydbBdbaAcafamcwfydbBdbawcefhwkaecxfheaDcifgDad6mbkab9cb83dbabcyf9cb83dbabcaf9cb83dbabcKf9cb83dbabczf9cb83dbabcwf9cb83dbawTmeao9cb83iKao9cb83izaoczfaocafawci2z1jjjbaoIdKhCaoIdChXaoIdzhQao9cb83iwao9cb83ibaoaoc:G:qefawz1jjjbJbbjZhkaoIdwgPJbbbbJbbjZaPaPNaoIdbgPaPNaoIdlgsasNMM:rgx:vaxJbbbb9BEgzNhxasazNhsaPazNhzaoc:G:qefheawhvinaecwfIdbaxNaeIdbazNasaeclfIdbNMMgPakaPak9DEhkaecxfheavcufgvmbkabaCUdwabaXUdlabaQUdbabaoId3UdxdndnakJ;n;m;m899FmbJbbbbhPaoc:G:qefheaocafhvinaCavcwfIdb:taecwfIdbgHNaQavIdb:taeIdbgONaXavclfIdb:taeclfIdbgLNMMaxaHNazaONasaLNMM:vgHaPaHaP9EEhPavc8KfhvaecxfheawcufgwmbkabazUd3abc8KfaxUdbabcafasUdbabcKfaCaxaPN:tUdbabcCfaXasaPN:tUdbabaQazaPN:tUdzabJbbjZakakN:t:rgkUdydndnaxJbbj:;axJbbj:;9GEgPJbbjZaPJbbjZ9FEJbb;:9cNJbbbZJbbb:;axJbbbb9GEMgP:lJbbb9p9DTmbaP:Ohexekcjjjj94hekabc8Ufae86bbdndnasJbbj:;asJbbj:;9GEgPJbbjZaPJbbjZ9FEJbb;:9cNJbbbZJbbb:;asJbbbb9GEMgP:lJbbb9p9DTmbaP:Ohvxekcjjjj94hvkabcRfav86bbdndnazJbbj:;azJbbj:;9GEgPJbbjZaPJbbjZ9FEJbb;:9cNJbbbZJbbb:;azJbbbb9GEMgP:lJbbb9p9DTmbaP:Ohqxekcjjjj94hqkabaq86b8SdndnaecKtcK91:YJbb;:9c:vax:t:lavcKtcK91:YJbb;:9c:vas:t:laqcKtcK91:YJbb;:9c:vaz:t:lakMMMJbb;:9cNJbbjZMgk:lJbbb9p9DTmbak:Ohexekcjjjj94hekaecFbaecFb9iEhexekabcjjj;8iBdycFbhekabae86b8Vxekab9cb83dbabcyf9cb83dbabcaf9cb83dbabcKf9cb83dbabczf9cb83dbabcwf9cb83dbkaoc:G;aef8Kjjjjbk:mvdouq99cbhi8Jjjjjbca9RglczfcwfcbBdbal9cb83izalcwfcbBdbal9cb83ibdnadTmbcbhvinaeaifhocbhrinalczfarfgwavawydbgwaoarfIdbgDaearawcx2ffIdb9DEBdbalarfgwavawydbgwaDaearawcx2ffIdb9EEBdbarclfgrcx9hmbkaicxfhiavcefgvad9hmbkkJbbbbhDcbhrcbhicbhvinaealarfydbcx2fgwIdwaealczfarfydbcx2fgoIdw:tgqaqNawIdbaoIdb:tgqaqNawIdlaoIdl:tgqaqNMMgqaDaqaD9EgwEhDavaiawEhiarclfhravcefgvci9hmbkaealczfaicdtgvfydbcx2fgrIdwaealavfydbcx2fglIdwMJbbbZNhqarIdlalIdlMJbbbZNhkarIdbalIdbMJbbbZNhxaD:rJbbbZNhDdnadTmbindnaecwfIdbgmaq:tgPaPNaeIdbgsax:tgPaPNaeclfIdbgzak:tgPaPNMMgPaDaDN9ETmbaqaDaP:rgH:vJbbbZNJbbbZMgPNamJbbjZaP:tgONMhqakaPNazaONMhkaxaPNasaONMhxaDaHMJbbbZNhDkaecxfheadcufgdmbkkabaDUdxabaqUdwabakUdlabaxUdbkjeeiu8Jjjjjbcj8W9Rgr8Kjjjjbaici2hwdnaiTmbawceawce0EhDarhiinaiaeadRbbcdtfydbBdbadcefhdaiclfhiaDcufgDmbkkabarawaladaoz:hjjjbarcj8Wf8Kjjjjbk:Ylequ8Jjjjjbcjx9Rgl8Kjjjjbcbhvalcjqfcbaiz:njjjb8AdndnadTmbcjehoaehrincuhwarhDcuhqavhkdninawakaoalcjqfaDcefRbbfRbb9RcFeGci6aoalcjqfaDRbbfRbb9RcFeGci6faoalcjqfaDcdfRbbfRbb9RcFeGci6fgxaq9mgmEhwdnammbaxce0mdkaxaqaxaq9kEhqaDcifhDadakcefgk9hmbkkaeawci2fgDcdfRbbhqaDcefRbbhxaDRbbhkaeavci2fgDcifaDawav9Rci2z:qjjjb8Aakalcjqffaocefgo86bbaxalcjqffao86bbaDcdfaq86bbaDcefax86bbaDak86bbaqalcjqffao86bbarcifhravcefgvad9hmbkalcFeaiz:njjjbhoadci2gDceaDce0EhqcbhxindnaoaeRbbgkfgwRbbgDcFe9hmbawax86bbaocjdfaxcdtfabakcdtfydbBdbaxhDaxcefhxkaeaD86bbaecefheaqcufgqmbkaxcdthDxekcbhDkabalcjdfaDz:mjjjb8Aalcjxf8Kjjjjbk9teiucbcbyd11jjbgeabcifc98GfgbBd11jjbdndnabZbcztgd9nmbcuhiabad9RcFFifcz4nbcuSmekaehikaik;LeeeudndnaeabVciGTmbabhixekdndnadcz9pmbabhixekabhiinaiaeydbBdbaiclfaeclfydbBdbaicwfaecwfydbBdbaicxfaecxfydbBdbaeczfheaiczfhiadc9Wfgdcs0mbkkadcl6mbinaiaeydbBdbaeclfheaiclfhiadc98fgdci0mbkkdnadTmbinaiaeRbb86bbaicefhiaecefheadcufgdmbkkabk;aeedudndnabciGTmbabhixekaecFeGc:b:c:ew2hldndnadcz9pmbabhixekabhiinaialBdbaicxfalBdbaicwfalBdbaiclfalBdbaiczfhiadc9Wfgdcs0mbkkadcl6mbinaialBdbaiclfhiadc98fgdci0mbkkdnadTmbinaiae86bbaicefhiadcufgdmbkkabk9teiucbcbyd11jjbgeabcrfc94GfgbBd11jjbdndnabZbcztgd9nmbcuhiabad9RcFFifcz4nbcuSmekaehikaik9:eiuZbhedndncbyd11jjbgdaecztgi9nmbcuheadai9RcFFifcz4nbcuSmekadhekcbabae9Rcifc98Gcbyd11jjbfgdBd11jjbdnadZbcztge9nmbadae9RcFFifcz4nb8Akk:;Deludndndnadch9pmbabaeSmdaeabadfgi9Rcbadcet9R0mekabaead;8qbbxekaeab7ciGhldndndnabae9pmbdnalTmbadhvabhixikdnabciGmbadhvabhixdkadTmiabaeRbb86bbadcufhvdnabcefgiciGmbaecefhexdkavTmiabaeRbe86beadc9:fhvdnabcdfgiciGmbaecdfhexdkavTmiabaeRbd86bdadc99fhvdnabcifgiciGmbaecifhexdkavTmiabaeRbi86biabclfhiaeclfheadc98fhvxekdnalmbdnaiciGTmbadTmlabadcufgifglaeaifRbb86bbdnalciGmbaihdxekaiTmlabadc9:fgifglaeaifRbb86bbdnalciGmbaihdxekaiTmlabadc99fgifglaeaifRbb86bbdnalciGmbaihdxekaiTmlabadc98fgdfaeadfRbb86bbkadcl6mbdnadc98fgocd4cefciGgiTmbaec98fhlabc98fhvinavadfaladfydbBdbadc98fhdaicufgimbkkaocx6mbaec9Wfhvabc9WfhoinaoadfgicxfavadfglcxfydbBdbaicwfalcwfydbBdbaiclfalclfydbBdbaialydbBdbadc9Wfgdci0mbkkadTmdadhidnadciGglTmbaecufhvabcufhoadhiinaoaifavaifRbb86bbaicufhialcufglmbkkadcl6mdaec98fhlabc98fhvinavaifgecifalaifgdcifRbb86bbaecdfadcdfRbb86bbaecefadcefRbb86bbaeadRbb86bbaic98fgimbxikkavcl6mbdnavc98fglcd4cefcrGgdTmbavadcdt9RhvinaiaeydbBdbaeclfheaiclfhiadcufgdmbkkalc36mbinaiaeydbBdbaiaeydlBdlaiaeydwBdwaiaeydxBdxaiaeydzBdzaiaeydCBdCaiaeydKBdKaiaeyd3Bd3aecafheaicafhiavc9Gfgvci0mbkkavTmbdndnavcrGgdmbavhlxekavc94GhlinaiaeRbb86bbaicefhiaecefheadcufgdmbkkavcw6mbinaiaeRbb86bbaiaeRbe86beaiaeRbd86bdaiaeRbi86biaiaeRbl86blaiaeRbv86bvaiaeRbo86boaiaeRbr86braicwfhiaecwfhealc94fglmbkkabkkAebcjwkxebbbdbbbzNbb",e=new Uint8Array([32,0,65,2,1,106,34,33,3,128,11,4,13,64,6,253,10,7,15,116,127,5,8,12,40,16,19,54,20,9,27,255,113,17,42,67,24,23,146,148,18,14,22,45,70,69,56,114,101,21,25,63,75,136,108,28,118,29,73,115]);if(typeof WebAssembly!="object")return{supported:!1};var t,i=WebAssembly.instantiate(a(n),{}).then(function(u){t=u.instance,t.exports.__wasm_call_ctors()});function a(u){for(var p=new Uint8Array(u.length),g=0;g<u.length;++g){var d=u.charCodeAt(g);p[g]=d>96?d-97:d>64?d-39:d+4}for(var b=0,g=0;g<u.length;++g)p[b++]=p[g]<60?e[p[g]]:(p[g]-60)*64+p[++g];return p.buffer.slice(0,b)}function s(u){if(!u)throw new Error("Assertion failed")}function r(u){return new Uint8Array(u.buffer,u.byteOffset,u.byteLength)}var A=48,o=16;function c(u,p){var g=u.meshlets[p*4+0],d=u.meshlets[p*4+1],b=u.meshlets[p*4+2],E=u.meshlets[p*4+3];return{vertices:u.vertices.subarray(g,g+b),triangles:u.triangles.subarray(d,d+E*3)}}function h(u,p,g,d,b,E,I){var C=t.exports.sbrk,x=t.exports.meshopt_buildMeshletsBound(u.length,b,E),v=C(x*o),_=C(x*b*4),M=C(x*E*3),B=C(u.byteLength),D=C(p.byteLength),R=new Uint8Array(t.exports.memory.buffer);R.set(r(u),B),R.set(r(p),D);var P=t.exports.meshopt_buildMeshlets(v,_,M,B,u.length,D,g,d,b,E,I);R=new Uint8Array(t.exports.memory.buffer);for(var G=R.subarray(v,v+P*o),O=new Uint32Array(G.buffer,G.byteOffset,G.byteLength/4).slice(),k=0;k<P;++k){var K=O[k*4+0],H=O[k*4+1],g=O[k*4+2],ee=O[k*4+3];t.exports.meshopt_optimizeMeshlet(_+K*4,M+H,ee,g)}var oe=O[(P-1)*4+0],le=O[(P-1)*4+1],Ee=O[(P-1)*4+2],Ue=O[(P-1)*4+3],Qe=oe+Ee,Ce=le+(Ue*3+3&-4),j={meshlets:O,vertices:new Uint32Array(R.buffer,_,Qe).slice(),triangles:new Uint8Array(R.buffer,M,Ce*3).slice(),meshletCount:P};return C(v-C(0)),j}function l(u){var p=new Float32Array(t.exports.memory.buffer,u,A/4);return{centerX:p[0],centerY:p[1],centerZ:p[2],radius:p[3],coneApexX:p[4],coneApexY:p[5],coneApexZ:p[6],coneAxisX:p[7],coneAxisY:p[8],coneAxisZ:p[9],coneCutoff:p[10]}}function m(u,p,g,d){var b=t.exports.sbrk,E=[],I=b(p.byteLength),C=b(u.vertices.byteLength),x=b(u.triangles.byteLength),v=b(A),_=new Uint8Array(t.exports.memory.buffer);_.set(r(p),I),_.set(r(u.vertices),C),_.set(r(u.triangles),x);for(var M=0;M<u.meshletCount;++M){var B=u.meshlets[M*4+0],D=u.meshlets[M*4+0+1],R=u.meshlets[M*4+0+3];t.exports.meshopt_computeMeshletBounds(v,C+B*4,x+D,R,I,g,d),E.push(l(v))}return b(I-b(0)),E}function f(u,p,g,d){var b=t.exports.sbrk,E=b(A),I=b(u.byteLength),C=b(p.byteLength),x=new Uint8Array(t.exports.memory.buffer);x.set(r(u),I),x.set(r(p),C),t.exports.meshopt_computeClusterBounds(E,I,u.length,C,g,d);var v=l(E);return b(E-b(0)),v}return{ready:i,supported:!0,buildMeshlets:function(u,p,g,d,b,E){s(u.length%3==0),s(p instanceof Float32Array),s(p.length%g==0),s(g>=3),s(d<=255||d>0),s(b<=512),s(b%4==0),E=E||0;var I=u.BYTES_PER_ELEMENT==4?u:new Uint32Array(u);return h(I,p,p.length/g,g*4,d,b,E)},computeClusterBounds:function(u,p,g){s(u.length%3==0),s(u.length/3<=512),s(p instanceof Float32Array),s(p.length%g==0),s(g>=3);var d=u.BYTES_PER_ELEMENT==4?u:new Uint32Array(u);return f(d,p,p.length/g,g*4)},computeMeshletBounds:function(u,p,g){return s(u.meshletCount!=0),s(p instanceof Float32Array),s(p.length%g==0),s(g>=3),m(u,p,p.length/g,g*4)},extractMeshlet:function(u,p){return s(p>=0&&p<u.meshletCount),c(u,p)}}})();await gc.ready;var hA=4096;function mb(n,e,t){let i=new Uint32Array(4097),a=new Uint32Array(4097),s=0,r=0;for(let o=0;o<n.length;o++){let c=n[o];c&&(e[o]&&(i[c]++,s++),t[o]&&(a[c]++,r++))}if(s<100||r<100)return;let A=0;for(let o=1;o<i.length;o++)A+=Math.min(i[o]/s,a[o]/r);if(!(A>.6))return Float32Array.from(n,o=>{let c=i[o]/s,h=a[o]/r;return(c-h)/(c+h+.001)})}function bb(n,e,t,i){let a=new Map,s=[],r=new T;for(let A of n){let o=new jt(A);if(o.origin.y-e<.15)continue;let c=new Uint8Array(A.depth.length),h=new Uint8Array(A.depth.length),l=0;for(let f=0;f<A.depth.length;f++){let u=A.depth[f];if(!(u>=.3&&u<1.5))continue;o.point(f%A.width,Math.floor(f/A.width),u,r);let p=r.y-e;Math.abs(p)<i&&l++,Math.abs(p)<t?h[f]=1:p>t&&(c[f]=1)}if(l<A.depth.length*.15)continue;let m=A.colors?mb(A.colors,c,h):void 0;s.push({view:o,raised:c,confidence:m});for(let f=0;f<A.depth.length;f+=3){if(!c[f])continue;o.point(f%A.width,Math.floor(f/A.width),A.depth[f],r);let u=r.y-e;if(u<2*t||u>.4)continue;let p=Math.round(r.x/.05),g=Math.round(r.z/.05),d=p+hA*g,b=a.get(d);b||a.set(d,b={x:p,z:g,views:new Set,heights:[]}),b.views.add(o),b.heights.push(u)}}return{bins:a,masks:s}}function Ib(n,e){let t=[];for(let[i,a]of n)(a.views.size<e||a.heights.length<e*4)&&n.delete(i);for(let[i,a]of n){n.delete(i);let s=[a];for(let{x:r,z:A}of s)for(let o of[1,-1,hA,-hA]){let c=r+hA*A+o,h=n.get(c);h&&(s.push(h),n.delete(c))}s.length>=2&&t.push(s)}return t.sort((i,a)=>Math.max(...a.map(s=>s.views.size))-Math.max(...i.map(s=>s.views.size)))}function pc(n,e,t,i){let a=new Int32Array(n.length),s=new Int32Array(n.length),r=[-1,1,-e,e,-e*t,e*t],A=0,o=0;for(let f=0;f<n.length;f++){if(n[f]>=0||a[f])continue;let u=1;s[0]=f,a[f]=f+1;for(let p=0;p<u;p++){let g=s[p];for(let d of r){if(d===-e&&Math.floor(g/e)%t===0)continue;let b=g+d;n[b]<0&&!a[b]&&(a[b]=f+1,s[u++]=b)}}u>o&&(o=u,A=f+1)}if(o<100)return!1;let c=0,h=0,l=0,m=0;for(let f=0;f<n.length;f++){if(a[f]!==A){n[f]<0&&(n[f]=.7),a[f]=0,Math.floor(f/e)%t===0&&(a[f]=-1,s[m++]=f);continue}let u=f%e,p=Math.floor(f/e)%t,g=Math.floor(f/(e*t));p||c++,(u===1||g===1||u===e-2||g===i-2||p===t-2)&&l++,h=Math.max(h,p)}if(c<4||h<5||l>=o*.01)return!1;for(let f=0;f<m;f++)for(let u of r){let p=s[f]+u;a[p]===0&&(a[p]=-1,s[m++]=p)}for(let f=0;f<n.length;f++)a[f]===0&&(n[f]=-.7);return!0}function mc(n,e,t,i){let a=[1,e,e*t];for(let s=0;s<8;s++){let r=!1;for(let A=0;A<i-1;A++)for(let o=0;o<t-1;o++)for(let c=0;c<e-1;c++){let h=c+e*(o+t*A);for(let l=0;l<3;l++){let m=h+a[l],f=h+a[(l+1)%3],u=m+f-h;if(n[h]<0!=n[u]<0||n[m]<0!=n[f]<0||n[m]<0==n[h]<0)continue;let p=n[h]<0?n[h]>n[u]?h:u:n[m]>n[f]?m:f;n[p]=-n[p],r=!0}}if(!r)return!0}return!1}function Eb(n,e,t,i,a,s,r){let A=n.map(Qe=>Qe.x*.05),o=n.map(Qe=>Qe.z*.05),c=Math.min(...A),h=Math.max(...A),l=Math.min(...o),m=Math.max(...o),f=h-c+.05,u=m-l+.05;if(Math.max(f,u)>.7)return;let p=n.flatMap(Qe=>Qe.heights).sort((Qe,Ce)=>Qe-Ce),g=p[Math.floor(.95*p.length)],d=Math.cbrt((f+.07)*(u+.07)*(g*1.6+.04)/45e4),b=Math.min(i,Math.max(.005,d,Math.max(f,u,g)/72)),E=Math.floor((c-.06)/b),I=t/b,C=Math.floor((l-.06)/b),x=Math.ceil((h+.06)/b)-E,v=Math.ceil((g*1.6+.04)/b),_=Math.ceil((m+.06)/b)-C;if(x*v*_>5e5)return;let M=(c+h)/2,B=(l+m)/2,D=new Set;for(let Qe of new Set(n.flatMap(Ce=>[...Ce.views]))){let Ce=Qe.origin.x-M,j=Qe.origin.z-B;Math.hypot(Ce,j)>.55*(Qe.origin.y-t)&&D.add((Math.round(Math.atan2(Ce,j)*4/Math.PI)+8)%8)}if(D.size<4)return;let R=new Float32Array(x*v*_),P=new Uint8Array(R.length),G=e.some(Qe=>Qe.confidence)?g:Math.min(g,3*a),O=e.length,k=r.space("detail-grid",80),K=r.space("detail-refs",Math.max(1,O)*64*8),H=e.map(({view:Qe,raised:Ce,confidence:j},J)=>{let ge=Qe.f,ye=(Be,Ve)=>Ve?r.space("detail-"+Be+J,Ve.byteLength):0;return{view:Qe,raised:Ce,confidence:j,f:ge,depth:ye("depth",ge.depth),raisedPtr:ye("raised",Ce),confidencePtr:ye("confidence",j),prediction:ye("prediction",ge.prediction),likelihood:ye("likelihood",ge.likelihood),mask:ye("mask",ge.mask)}}),ee=r.space("detail-field",R.length*4),oe=r.space("detail-support",P.length),le=r.buffer;new Float64Array(le,k,10).set([E,I,C,x,v,_,b,g,G,a]);let Ee=new Float64Array(le,K,O*64),Ue=(Qe,Ce)=>{Ce&&new Uint8Array(le,Qe,Ce.byteLength).set(new Uint8Array(Ce.buffer,Ce.byteOffset,Ce.byteLength))};for(let[Qe,Ce]of H.entries()){let{view:j,f:J}=Ce,ge=Qe*64;Ee.set(j.toCamera.elements,ge),Ee.set(J.projection,ge+16),Ee.set(J.uv,ge+32);let ye=j.origin.x-M,Be=j.origin.z-B,Ve=Math.hypot(ye,Be)<.55*(j.origin.y-t)?8:(Math.round(Math.atan2(ye,Be)*4/Math.PI)+8)%8;Ee.set([J.width,J.height,Ce.depth,Ce.raisedPtr,Ce.confidencePtr,Ce.prediction,Ce.likelihood,Ce.mask,J.gray?.w??0,J.gray?.h??0,J.trust??NaN,Ve],ge+48),Ue(Ce.depth,J.depth),Ue(Ce.raisedPtr,Ce.raised),Ue(Ce.confidencePtr,Ce.confidence),Ue(Ce.prediction,J.prediction),Ue(Ce.likelihood,J.likelihood),Ue(Ce.mask,J.mask)}if(r.parallel(dc,[_,k,K,O,ee,oe],_),R.set(new Float32Array(r.buffer,ee,R.length)),P.set(new Uint8Array(r.buffer,oe,P.length)),!!Cb(R,x,v,_))return{step:b,x:E,y:I,z:C,w:x,h:v,l:_,field:R,support:P,floor:t,threshold:s}}var a0=(n,e,t,i)=>mc(n,e,t,i)&&pc(n,e,t,i);function Cb(n,e,t,i,a=!1){if(a){for(let r=0;r<i;r++)for(let A=0;A<t;A++)for(let o=0;o<e;o++)(!o||o===e-1||!r||r===i-1||A===t-1)&&(n[o+e*(A+t*r)]=.7);return mc(n,e,t,i)&&pc(n,e,t,i)}let s=new Float32Array(n.length);for(let[r,A]of[[n,s],[s,n]])for(let o=0;o<i;o++)for(let c=0;c<t;c++)for(let h=0;h<e;h++){let l=h+e*(c+t*o);if(!h||h===e-1||!o||o===i-1||c===t-1){A[l]=.7;continue}let m=r[l-1]+r[l+1]+r[l-e*t]+r[l+e*t]+r[l+e]+r[c?l-e:l];A[l]=(m+2*r[l])/8}return mc(n,e,t,i)&&pc(n,e,t,i)}function s0(n,e,t,i=new ii(!1)){if(!(n.length<10))for(let a of e){if(a.normal[1]!==-1)continue;let s=-a.offset,r=Math.max(.018,Math.min(.032,a.tolerance)),{bins:A,masks:o}=bb(n,s,r,a.tolerance);if(!(o.length<10))for(let c of[.18,.3]){let h=Ib(new Map(A),Math.max(4,Math.ceil(o.length*c)));for(let l of h.slice(0,3)){let m=Eb(l,o,s,t,a.tolerance,r,i);if(m)return m}}}}var yb=-2147483648,lA=new Uint8Array(256);for(let n=0;n<4;n++){let e=1<<n|1<<7-n;lA[e]=lA[255-e]=7-n}function Bb(n,e,t){let i=new Int32Array(e).fill(-1),a=new Int32Array(n.length),s=0;for(let A=0;A<n.length;A++){let o=n[A];i[o]<0&&s++,a[A]=i[o],i[o]=A}if(s-n.length/6!==t||!s)return!1;let r=new Int32Array(e).fill(-1);for(let A=0;A<e;A++){if(i[A]<0)continue;let o=-1,c=0;for(let l=i[A];l>=0;l=a[l]){let m=n[l%3===2?l-2:l+1],f=n[l%3===0?l+2:l-1];if(r[m]>=0||m===f||m===A||f===A)return!1;r[m]=f,o=m,c++}let h=o;do{let l=r[h];if(l<0)return!1;r[h]=-1,h=l}while(--c);if(h!==o)return!1}return!0}function r0(n,e){let{w:t,h:i,l:a,step:s,field:r,support:A}=n,o=[1,t,t*i],c=t*i,h=new Int32Array(r.length),l=new Uint8Array(r.length),m=[],f=[],u=new Float32Array(8);for(let C=0;C<a-1;C++)for(let x=-1;x<i-1;x++)for(let v=0;v<t-1;v++){let _=v+t*(x+i*C),M=0,B=0,D=0,R=0,P=255,G=0;for(let k=0;k<8;k++){let K=k&1,H=k>>1&1,ee=k>>2,oe=_+K+H*t+ee*c,le=u[k]=x+H<0?.7:r[oe];le<0&&(G|=1<<k,P=Math.min(P,A[oe]));for(let Ee=0;Ee<3;Ee++){if(!(k&1<<Ee))continue;let Ue=u[k^1<<Ee];if(le<0==Ue<0)continue;let Qe=le/(le-Ue);M+=K-(Ee===0?Qe:0),B+=H-(Ee===1?Qe:0),D+=ee-(Ee===2?Qe:0),R++}}if(!R)continue;let O=_+t;if(h[O]=m.length,lA[G]){l[O]=lA[G];for(let k of[7-l[O],l[O]]){let K=u[k],H=ee=>{let oe=K/(K-u[k^ee])/3;return cA(k&ee?1-oe:oe)};m.push((n.x+v+H(1))*s,n.floor+(x+H(2))*s,(n.z+C+H(4))*s,P)}}else m.push((n.x+v+cA(M/R))*s,n.floor+Math.max(0,x+cA(B/R))*s,(n.z+C+cA(D/R))*s,P);for(let k=0;k<3;k++){if((G&1)===(G>>(1<<k)&1))continue;let K=(k+(G&1?1:2))%3,H=(k+(G&1?2:1))%3,ee=O-o[K],oe=ee-o[H],le=O-o[H];for(let Ee of[O,ee,oe,O,oe,le]){let Ue=h[Ee];if(l[Ee]){let Qe=(Ee===ee||Ee===oe?1<<K:0)|(Ee===le||Ee===oe?1<<H:0);(l[Ee]&~(1<<k))===Qe&&(Ue+=4)}f.push(Ue/4)}if(f.length>3*Ll)return}}let p=f.length/3,g=m.length/4-p/2,d=new Uint32Array(f),b=0;if((e??p>8e4)&&p){let C=new Float32Array(m);for(let x=s/16;x>=s/64;x/=2){let[v,_]=gc.simplify(d,C,4,0,x,["ErrorAbsolute","LockBorder"]);if(v.length===d.length)break;if(Bb(v,C.length/4,g)){d=v,b=_;break}}}let E=new Float32Array(3*d.length),I=new Float32Array(2*d.length);for(let C=0;C<d.length;C++){let x=d[C]*4;E[3*C]=m[x],E[3*C+1]=m[x+1],E[3*C+2]=m[x+2],I[2*C]=m[x+3],I[2*C+1]=-1}return{id:yb,positions:E,stats:I,euler:g,sourceTriangles:p,error:b}}var cA=n=>Math.max(.01,Math.min(.99,n)),Ll=4e5;function A0(n,e,t){let i=new Set,a=e.positions,s=1/0,r=-1/0,A=(h,l)=>Math.round(h/t)+65536*Math.round(l/t);for(let h=0;h<a.length;h+=3){s=Math.min(s,a[h+1]),r=Math.max(r,a[h+1]);let l=A(a[h],a[h+2]);for(let m=-1;m<=1;m++)for(let f=-1;f<=1;f++)i.add(l+m+65536*f)}let o=[e],c=a.length/9;for(let h of n.values()){if(h.id===e.id)continue;let{positions:l,stats:m}=h,f,u=0;for(let p=0;p<l.length;p+=9){let g=(l[p+1]+l[p+4]+l[p+7])/3;if(g>s+.005&&g<r+2*t&&i.has(A((l[p]+l[p+3]+l[p+6])/3,(l[p+2]+l[p+5]+l[p+8])/3))){if(f??={id:h.id,positions:l.slice(),stats:m.slice()},g-s>2*t)continue;let d=(l[p+3]-l[p])*(l[p+8]-l[p+2])-(l[p+6]-l[p])*(l[p+5]-l[p+2]);if(Math.abs(d)<1e-8)continue}f&&(f.positions.set(l.subarray(p,p+9),u*9),f.stats.set(m.subarray(p/9*6,p/9*6+6),u*6));for(let d=0;d<3;d++){let b=p+d*3;l[b+1]<=s+.001||l[b+1]>s+3*t||!i.has(A(l[b],l[b+2]))||(f??={id:h.id,positions:l.slice(),stats:m.slice()},f.positions[u*9+d*3+1]=s,f.stats[u*6+d*2+1]=-1)}u++}f&&o.push({id:h.id,positions:f.positions.slice(0,u*9),stats:f.stats.slice(0,u*6)}),c+=u}if(!(c>Ll)){for(let h of o)h.positions.length?n.set(h.id,h):n.delete(h.id);return{triangles:c}}}var It=20,Tt=8,on=9,dA=Tt/It,bc=Tt*Tt*on,An=(n,e)=>n*16777216+e,qa=(n,e)=>((e&7)*Tt+(n&7))*on,Ol=.08;function Gl(n,e){let t=Math.floor(n/Ol),i=Math.min(Math.floor(e/Ol),t+23),a=0;for(let s=t;s<=i;s++)a|=1<<(s%24+24)%24;return a}var Hl=class{tiles=new Map;solids;friends;reach;get size(){return this.tiles.size}changes=0;measuredAt=-1/0;noise=0;get rough(){if(this.changes-this.measuredAt<40)return this.noise;this.measuredAt=this.changes;let e=[],t=Math.ceil(this.tiles.size/60),i=0;for(let{data:a}of this.tiles.values())if(!(i++%t))for(let s=0;s<Tt*Tt;s+=5){let r=s%Tt<Tt/2?s+Tt/2:s-Tt/2,A=Math.abs(a[s*on]-a[r*on]);A<.3&&e.push(A)}return e.length>=30&&(e.sort((a,s)=>a-s),this.noise=e[e.length>>1]*1.4826/Math.SQRT2),this.noise}apply({tiles:e,removed:t}){(e.length||t.length)&&this.changes++;for(let i of t)this.tiles.delete(i);for(let i=0;i<e.length;i+=bc+2){let a=e[i],s=e[i+1],r=An(a,s),A=this.tiles.get(r);A||this.tiles.set(r,A={x:a,z:s,data:new Float32Array(bc)}),A.data.set(e.subarray(i+2,i+2+bc))}}*near(e,t,i){if(yield*this.scanned(e,t,i),this.solids?.size)for(let a of this.solids.near(e,t,i))yield{x:NaN,z:NaN,data:a}}*scanned(e,t,i){let a=Math.floor((e+i)/dA),s=Math.floor((t+i)/dA);for(let r=Math.floor((t-i)/dA);r<=s;r++)for(let A=Math.floor((e-i)/dA);A<=a;A++){let o=this.tiles.get(An(A,r));o&&(yield o)}}height(e,t,i,a,s=1/0){let r=this.level(e,t,i,a,s);return this.solids?.size?this.solids.height(e,t,i,a,s,r):r}level(e,t,i,a,s){let r=Math.floor(e*It),A=Math.floor(t*It),o=this.tiles.get(An(r>>3,A>>3))?.data;if(!o)return;let c=qa(r,A),h=o[c],l=o[c+1];if(l>=i&&l<=a&&(!(h>=i&&h<=a)||(s===1/0?l>h:Math.abs(l-s)<Math.abs(h-s))))return l;if(h>=i&&h<=a)return h}column(e,t){let i=Math.floor(e*It),a=Math.floor(t*It),s=this.tiles.get(An(i>>3,a>>3))?.data;if(!s)return;let r=qa(i,a);return s[r]===s[r]||s[r+1]===s[r+1]||s[r+2]===s[r+2]?s.subarray(r,r+4):void 0}probe(e,t,i,a,s){if(this.solids?.size){let r=this.solids.probe(e,t,i,s.climb,s.high);if(r!==void 0)return r}return this.measured(e,t,i,a,s)}measured(e,t,i,a,s){let r=s.climb,A=s.low,o=s.high,c=Math.floor(e*It),h=Math.floor(t*It),l=this.tiles.get(An(c>>3,h>>3))?.data;if(!l)return;let m=qa(c,h);if(l[m+2]<=i+o&&l[m+3]>=i+A)return 1/0;for(let u=0;u<2;u++){let p=u?a:i,g;for(let d=m;d<=m+1;d++)l[d]>p+r||!(l[d]>p-2.5)||(g===void 0||Math.abs(l[d]-p)<Math.abs(g-p))&&(g=l[d]);if(g!==void 0)return g}let f=Gl(i+A,i+o);if((l[m+8]&f)===f)return i}explains(e,t,i){let a=Math.floor(e*It),s=Math.floor(i*It),r=this.tiles.get(An(a>>3,s>>3))?.data;if(!r)return 0;let A=qa(a,s),o=r[A],c=r[A+1];if(Math.abs(o-t)<.055||Math.abs(c-t)<.055||t>r[A+2]-.05&&t<r[A+3]+.05&&Math.abs((e-r[A+4])*r[A+6]+(i-r[A+5])*r[A+7])<.055)return 1;let h=Number.isNaN(c)||o<c?o:c,l=Number.isNaN(c)||o>c?o:c;return t<h-.12||t>l+.12&&!(t<r[A+3]+.12)||r[A+8]&Gl(t,t)?-1:0}hit(e,t,i){let{origin:a,direction:s}=e;if(s.y===-1&&!i){let A=this.height(a.x,a.z,a.y-t,a.y);return A===void 0?void 0:new T(a.x,A,a.z)}let r=this.solids?.size?this.solids.hit(e,t,i):void 0;return this.trace(e,r??t,i)??(r===void 0?void 0:e.at(r,new T))}trace(e,t,i){let{origin:a,direction:s}=e,r=Math.floor(a.x*It),A=Math.floor(a.z*It),o=Math.sign(s.x),c=Math.sign(s.z),h=1/(Math.abs(s.x)*It),l=1/(Math.abs(s.z)*It),m=o?((r+(o>0?1:0))/It-a.x)/s.x:1/0,f=c?((A+(c>0?1:0))/It-a.z)/s.z:1/0;for(let u=0;u<t;){let p=Math.min(m,f,t),g=this.tiles.get(An(r>>3,A>>3))?.data;if(g){let d=qa(r,A),b=1/0;if(s.y)for(let E=d;E<=d+1;E++){let I=(g[E]-a.y)/s.y;I>=u-.01&&I<=p+.01&&I>=0&&I<t&&I<b&&(b=I)}if(i&&Number.isFinite(g[d+2])){let E=g[d+6],I=g[d+7],C=((g[d+4]-a.x)*E+(g[d+5]-a.z)*I)/(s.x*E+s.z*I),x=a.y+C*s.y;C>=u-.01&&C<=p+.01&&C>=0&&C<t&&x>=g[d+2]&&x<=g[d+3]&&(b=Math.min(b,C))}if(b<1/0)return e.at(b,new T)}u=p,m<=f?(m+=h,r+=o):(f+=l,A+=c)}}visit(e,t,i,a){for(let{x:s,z:r,data:A}of this.scanned(e.x,e.z,t))for(let o=0;o<A.length;o+=on){if(i){let c=(s*Tt+o/on%Tt+.5)/It,h=(r*Tt+Math.floor(o/on/Tt)+.5)/It;Number.isFinite(A[o])&&i(c,A[o],h),Number.isFinite(A[o+1])&&i(c,A[o+1],h)}Number.isFinite(A[o+2])&&a(A[o+4],A[o+2],A[o+3],A[o+5])}}};function xb(n){let e=[],{packets:t}=n,i=0;for(let a=1;a<t.length;a++){let s=t[a-1].entry,r=t[a].entry,A=Math.hypot(...[12,13,14].map(o=>s.pose[o]-r.pose[o]));(r.interrupted||r.time-s.time>1800||A>.45)&&(e.push({start:i,end:a}),i=a)}return e.push({start:i,end:t.length}),e}function zl(n,e,t,i,a,s,r){let{depth:A}=e.f,o=t.filter(x=>x.origin.distanceTo(e.origin)>.12),c=o.map(x=>n.copy(x.f.depth)),h=A.length,l=n.space("vote-x",h*4),m=n.space("vote-y",h*4),f=n.space("vote-z",h*4),u=n.space("vote-depth",h*4),p=n.space("vote-refs",Math.max(1,o.length)*52*4),g=n.space("vote-out",Math.ceil(h/a)*4+16);new Float32Array(n.buffer,u,h).set(A),e.pointsInto(n,u,l,m,f);let d=new Float32Array(n.buffer,p,o.length*52);for(let[x,v]of o.entries())d.set(v.toCamera.elements,x*52),d.set(v.f.projection,x*52+16),d.set(v.f.uv,x*52+32),d[x*52+48]=v.f.width,d[x*52+49]=v.f.height,new Uint32Array(n.buffer,p+4*(x*52+50),1)[0]=c[x];let b=Math.ceil(h/a),E=512,I=Math.ceil(b/E);n.parallel(lc,[I,l,m,f,u,h,p,o.length,a,i,s,g,E],I);let C=new Uint16Array(n.buffer,g,b*2);for(let x=0,v=0;x<b;x++,v+=a)A[v]>=.3&&A[v]<=i&&r(v,C[2*x],C[2*x+1])}function u0(n,e,t,i=new ii){let a=n.f.depth.slice(),s=0;return zl(i,n,e,t,1,3,(r,A,o)=>{o>=3&&o>2*A&&A<3&&(a[r]=0,s++)}),{depth:a,rejected:s}}function Mb(n,e){let t=new Set,i=new ii,a=new T;for(let s of n){let r=Math.max(1,Math.ceil(s.f.depth.length/1e3)),{depth:A,width:o}=s.f;zl(i,s,n,e,r,0,(c,h,l)=>{h>=2&&h>=l&&(s.point(c%o,Math.floor(c/o),A[c],a),t.add(Math.round(10*a.x)+2048*(Math.round(10*a.y)+2048*Math.round(10*a.z))))})}return t.size}async function g0(n,e,t="auto",i=()=>!0){let a=xb(n),s={start:0,end:n.length,references:[],section:0};if(t==="all")return s;if(t==="auto"&&a.length===1&&(t="1"),t!=="auto"&&!a[Number(t)-1])throw Error("Unknown replay section");let r=s,A=0;for(let[o,c]of a.entries()){if(t!=="auto"&&Number(t)!==o+1)continue;let h=[],l=1;for(let d=c.start;d<c.end;d++){if(!i(d))continue;h.push(d);let b=n.packets[d].entry;l=Math.max(l,b.width*b.height)}let m=Math.min(32,Math.floor(2**21/l)),f=Math.max(1,Math.ceil(h.length/m)),u=await Promise.all(h.filter((d,b)=>b%f===0).map(d=>n.frame(d))),p={...c,references:u,section:o+1};if(t!=="auto")return p;let g=Mb(u.map(d=>new jt(d)),e);g>A&&(r=p,A=g)}return r}var ql=(n,e,t)=>1+((n>>4)*256+(e>>4)*16+(t>>4));async function Sb(n){let e=await createImageBitmap(n);try{let{width:t,height:i}=e;if(t*i>1024*1024)throw Error("Large reference image");let a=document.createElement("canvas");a.width=t,a.height=i;let s=a.getContext("2d");return s.drawImage(e,0,0),s.getImageData(0,0,t,i)}finally{e.close()}}function vb(n,e){let t=new jt(n).toViewUV.elements,i=new Uint16Array(n.depth.length);for(let a=0;a<i.length;a++){let s=(a%n.width+.5)/n.width,r=(Math.floor(a/n.width)+.5)/n.height,A=Math.floor((t[0]*s+t[4]*r+t[12])*e.width),o=Math.floor((t[1]*s+t[5]*r+t[13])*e.height);if(A<0||o<0||A>=e.width||o>=e.height)continue;let c=4*(A+o*e.width),h=e.data;i[a]=ql(h[c],h[c+1],h[c+2])}return i}function I0(n){if(n.length<10)return!1;let e=0,t=0;for(let i of n)for(let a=0;a<i.depth.length;a+=31)i.depth[a]>=.3&&i.depth[a]<.9&&e++,t++;return e>=t*.4}async function E0(n,e,t=()=>!0,i=Sb){let a=[];if(!n.images)return a;let s=[];for(let c=e.start;c<e.end;c++)n.packets[c].photo&&t(c)&&s.push(c);let r=32*1024**2,A=Math.min(64,s.length),o=0;for(let c=0;c<A;c++){let h=s[Math.floor((c+.5)*s.length/A)],l=await n.frame(h);if(o+l.depth.length*6>r)break;try{let m=await i(n.packets[h].photo),{width:f,height:u,data:p}=m,g=l.depth.length*6+f*u*3;if(a.length||(A=Math.min(A,Math.floor(r/g))),o+=g,o>r)break;let d=new Uint8Array(f*u),b=new Uint16Array(f*u);for(let E=0;E<d.length;E++)d[E]=p[E*4]+2*p[E*4+1]+p[E*4+2]>>2,b[E]=ql(p[E*4],p[E*4+1],p[E*4+2]);a.push({...l,id:h,photo:n.packets[h].photo,colors:vb(l,m),gray:{w:f,h:u,data:d,color:b}})}catch{}}return a}var wb=33,Vl=16,_b=3;function Db(n,e,t){if(!(e>=0&&t>=0&&e<n.w-1&&t<n.h-1))return-1;let i=Math.floor(e),a=Math.floor(t),s=e-i,r=t-a,A=i+a*n.w,o=n.data;return(o[A]*(1-s)+o[A+1]*s)*(1-r)+(o[A+n.w]*(1-s)+o[A+n.w+1]*s)*r}function C0(n,e,t,i){let a=t/Vl,s=n.filter(l=>l.gray).map(l=>new jt(l)),r=[],A=new T,o=new T,c=new T;for(let l=0;l<s.length;l++){let m=s[l],f=m.f,u=s.slice(l+1,l+5).find(C=>{let x=C.origin.distanceTo(m.origin);return x>.08&&x<.32});if(!u||m.origin.y-e<.15)continue;let p=u.f.gray,g=u.f.projection,d=Array.from({length:wb},()=>({n:0,x:0,y:0,xx:0,xy:0,yy:0})),b=f.gray,E=m.toViewUV.elements;for(let C=0;C<f.depth.length;C+=_b){let x=f.depth[C];if(!(x>=.3&&x<1.2))continue;let v=C%f.width,_=Math.floor(C/f.width);if(m.point(v,_,x,A),A.y-e<-t||A.y-e>t/3.5)continue;let M=(v+.5)/f.width,B=(_+.5)/f.height,D=Math.floor((E[0]*M+E[4]*B+E[12])*b.w),R=Math.floor((E[1]*M+E[5]*B+E[13])*b.h);if(D<0||R<0||D>=b.w||R>=b.h)continue;let P=b.data[D+R*b.w];c.copy(A).sub(m.origin).divideScalar(A.y-m.origin.y),o.copy(m.origin).addScaledVector(c,e-m.origin.y).applyMatrix4(u.toCamera);let G=u.pixel(o.x,o.y,o.z);if(!(o.z>=-.2||G<0||Math.abs(u.f.depth[G]+o.z)>2*t))for(let O=0;O<d.length;O++){o.copy(m.origin).addScaledVector(c,e-m.origin.y+(O-Vl)*a).applyMatrix4(u.toCamera);let k=Db(p,p.w*.5*(1+(g[0]*o.x+g[4]*o.y)/-o.z-g[8])-.5,p.h*.5*(1-(g[1]*o.x+g[5]*o.y)/-o.z+g[9])-.5);if(k<0)continue;let K=d[O];K.n++,K.x+=P,K.y+=k,K.xx+=P*P,K.xy+=P*k,K.yy+=k*k}}let I=d.map(({n:C,x,y:v,xx:_,xy:M,yy:B})=>{let D=Math.sqrt((_*C-x*x)*(B*C-v*v));return C>200&&D>16*C*C?(M*C-x*v)/D:0});r.push(I)}let h=Qb(r,i);if(h!==void 0)return e+h*a}function Qb(n,e){let t=new Float64Array(n[0]?.length??0),i=[];for(let p of n){let g=Math.max(...p),d=p.indexOf(g);if(!(g>.5&&d>0&&d<p.length-1&&g-Math.min(...p)>.06))continue;let b=p.reduce((E,I)=>E+I,0)/p.length;for(let E=0;E<p.length;E++)t[E]+=p[E]-b;i.push(d)}if(e?.push(...i.map(p=>p-(t.length>>1))),i.length<6)return;let a=0,s=1/0;for(let p=0;p<t.length;p++)t[p]>t[a]&&(a=p),s=Math.min(s,t[p]);if(a===0||a===t.length-1)return;let r=(t[a]+s)/2,A=a,o=a;for(;A>0&&t[A-1]>r;)A--;for(;o<t.length-1&&t[o+1]>r;)o++;let c=Math.max(1,(o-A)/2);if(i.filter(p=>Math.abs(p-a)<=c).length*2<=i.length)return;let h=t[a-1],l=t[a],m=t[a+1],f=h-2*l+m,u=f<0?Math.max(-.5,Math.min(.5,.5*(h-m)/f)):0;return a+u-(t.length>>1)}var Tb=[[-.29,.43,-.255,.29,.49,.255],[-.29,.91,-.255,.29,1.01,-.195],[-.29,.52,-.255,.29,.56,-.195],[-.24,.34,-.23,.24,.43,-.19],[-.24,.34,.19,.24,.43,.23],...[-1,1].flatMap(n=>[[n*.235-.034,0,.175,n*.235+.034,.43,.243],[n*.235-.034,0,-.25,n*.235+.034,1.01,-.182],[n*.235-.025,.14,-.2,n*.235+.025,.19,.2],[n*.235-.026,.34,-.2,n*.235+.026,.43,.2]]),...[-2,-1,0,1,2].map(n=>[n*.083-.021,.56,-.238,n*.083+.021,.91,-.195]),[-.67,-.05,-.62,.67,0,.62]];function Rb(n,e,t,i,a=128,s=112,r=.002){let A=new yt(55,a/s,.05,12);A.position.fromArray(n),A.lookAt(new T().fromArray(e)),A.updateMatrixWorld();let o={time:i,width:a,height:s,depth:new Float32Array(a*s),pose:A.matrixWorld.toArray(),projection:A.projectionMatrix.toArray(),uv:new Ke().toArray()},c=new jt(o),h=new T,l=1+i;for(let m=0;m<s;m++)for(let f=0;f<a;f++){c.point(f,m,1,h).sub(A.position);let u=1/(h.x||1e-10),p=1/(h.y||1e-10),g=1/(h.z||1e-10),d=1/0;for(let b of t){let E=(b[0]-n[0])*u,I=(b[3]-n[0])*u,C=(b[1]-n[1])*p,x=(b[4]-n[1])*p,v=(b[2]-n[2])*g,_=(b[5]-n[2])*g,M=Math.max(Math.min(E,I),Math.min(C,x),Math.min(v,_));M>0&&M<d&&M<=Math.min(Math.max(E,I),Math.max(C,x),Math.max(v,_))&&(d=M)}l=Math.imul(l,1664525)+1013904223>>>0,isFinite(d)&&(o.depth[m*a+f]=d+r*(l/2147483648-1))}return o}var Fb=40;function M0(n){let e=.62+n*Math.PI*2/Fb;return Rb([1.37*Math.sin(e),1.02+.32*Math.cos(2*e),1.37*Math.cos(e)],[0,.46,0],Tb,100*n)}var Ub;function _0(n,e,t,i,a=Ub??=new ii(!1)){let s=Nb(a,e),r=a.space("render-out",Math.max(4,t*i*4));return Pb(a,s,Math.floor(e.length/9),n,t,i,r),new Float32Array(a.buffer,r,t*i).slice()}function Nb(n,e){let t=3*Math.floor(e.length/9),i=n.space("render-positions",Math.max(4,12*t)),a=new Float32Array(n.buffer,i,3*t);for(let s=0;s<t;s++)a[s]=e[3*s],a[t+s]=e[3*s+1],a[2*t+s]=e[3*s+2];return i}function Pb(n,e,t,i,a,s,r){let A=n.space("render-mvp",128);new Float64Array(n.buffer,A,16).set(new Ke().fromArray(i.f.projection).multiply(i.toCamera).elements),new Float32Array(n.buffer,r,a*s).fill(0);let o=16/jl(16,a),c=Math.max(o,Math.ceil(s/n.threads/o)*o),h=Math.ceil(s/c);n.parallel(fc,[h,e,t,A,a,s,r,c],h)}var jl=(n,e)=>e?jl(e,n%e):n;export{$l as a,ed as b,di as c,Ss as d,Ri as e,vs as f,Dt as g,Ph as h,ka as i,Zt as j,br as k,Pi as l,qt as m,oa as n,ws as o,Si as p,Pt as q,td as r,bd as s,Ae as t,Bi as u,T as v,ze as w,Ds as x,Qn as y,oi as z,ci as A,Yi as B,Ke as C,zt as D,gt as E,Ei as F,He as G,fa as H,vt as I,Je as J,ut as K,Qt as L,Rn as M,$t as N,yt as O,ji as P,jA as Q,WA as R,Ns as S,KA as T,JA as U,ai as V,Un as W,Ea as X,Os as Y,Gs as Z,Hs as _,XA as $,ZA as aa,$A as ba,ya as ca,eo as da,zs as ea,to as fa,wa as ga,_a as ha,ro as ia,Ao as ja,oo as ka,Ra as la,co as ma,ho as na,lo as oa,fo as pa,uo as qa,go as ra,po as sa,Na as ta,Io as ua,At as va,Co as wa,Bo as xa,xo as ya,Mo as za,vl as Aa,BC as Ba,xC as Ca,MC as Da,SC as Ea,vC as Fa,wC as Ga,_C as Ha,DC as Ia,QC as Ja,TC as Ka,RC as La,sb as Ma,rb as Na,Ab as Oa,ob as Pa,cb as Qa,hb as Ra,lb as Sa,db as Ta,ii as Ua,fb as Va,PC as Wa,gb as Xa,jt as Ya,kC as Za,LC as _a,OC as $a,a0 as ab,Cb as bb,s0 as cb,yb as db,r0 as eb,A0 as fb,It as gb,Tt as hb,on as ib,dA as jb,bc as kb,An as lb,qa as mb,Gl as nb,Hl as ob,xb as pb,u0 as qb,g0 as rb,I0 as sb,E0 as tb,C0 as ub,_0 as vb,Fb as wb,M0 as xb};
/*! Bundled license information:

three/build/three.core.js:
three/build/three.module.js:
  (**
   * @license
   * Copyright 2010-2025 Three.js Authors
   * SPDX-License-Identifier: MIT
   *)
*/
