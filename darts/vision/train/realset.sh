# realset.sh <tag> <dartsdir> <MODEL or -> <CLOSE or -> [variants]: the real videos and altered copies of them, two at a time; prints final darts and rounds
W=$DARTS_WORK; cd $W; T=$1; D=$2; [ "$3" = - ] || export MODEL=$W/$3; [ "$4" = - ] || export CLOSE=$W/$4; shift 4; mkdir -p out/$T
for v in ${@:-plain dark squeeze persp}; do for s in a b; do f=video/f-$s-$v.mp4; [ $v = plain ] && f=video/$s.mp4; [ -s out/$T/$s-$v.json ] && continue; echo "$s-$v $f"; done; done | xargs -P 2 -L 1 bash -c 'THREADS=1 timeout 900 node node/sim.js '$D' $1 110 out/'$T'/$0.json > out/'$T'/$0.log 2>&1'
for f in out/$T/*.json; do n=$(basename $f .json); echo "$n $(./venv/bin/python code/score.py $f ${n%%-*} | grep final)"; done > out/$T/sum.txt
awk -v t=$T '{split($3,a,"/");split($5,b,"/");d+=a[1];n+=a[2];r+=b[1];m+=b[2]} END{print t": darts "d"/"n", rounds "r"/"m}' out/$T/sum.txt
