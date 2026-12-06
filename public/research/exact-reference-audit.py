"""Independent rational audit of the saved Three Rings recipe. Standard library only.

Checks finite algebra and graph geometry. It is not a proof assistant and does not
classify the attractor's intersections, fundamental group, or full symmetry.
"""
from fractions import Fraction as Q
from pathlib import Path
import json
import math

HERE = Path(__file__).resolve().parent
recipe = json.loads((HERE / 'source-rotational-seed-fractals-survey-open-center-m3-q1_2.json').read_text())
def vec(a): return tuple(Q(x) for x in a)
def mat(a): return tuple(vec(row) for row in a)
def add(a,b): return tuple(x+y for x,y in zip(a,b))
def sub(a,b): return tuple(x-y for x,y in zip(a,b))
def scale(a,s): return tuple(x*s for x in a)
def dot(a,b): return sum(x*y for x,y in zip(a,b))
def trans(a): return tuple(zip(*a))
def mv(a,v): return tuple(dot(row,v) for row in a)
def mm(a,b): return tuple(tuple(dot(row,col) for col in zip(*b)) for row in a)
def determinant(a): return a[0][0]*(a[1][1]*a[2][2]-a[1][2]*a[2][1])-a[0][1]*(a[1][0]*a[2][2]-a[1][2]*a[2][0])+a[0][2]*(a[1][0]*a[2][1]-a[1][1]*a[2][0])
I=mat([[1,0,0],[0,1,0],[0,0,1]])
G=mat([[0,0,1],[1,0,0],[0,1,0]])
maps=[]
for m in recipe['exact_maps']:
 r=Q(m['r']); R=mat(m['R']); t=vec(m['t'])
 assert 0<r<1 and r==Q(1,12)
 assert mm(trans(R),R)==I and determinant(R)==1
 A=tuple(scale(row,r) for row in R)
 for p,q in zip(m['source_endpoints'],m['edge']): assert add(mv(A,vec(p)),t)==vec(q)
 maps.append((A,t))
assert len(set(maps))==117
conjugacy=[]
for A,t in maps:
 conjugate=(mm(mm(G,A),trans(G)),mv(G,t))
 assert conjugate in maps
 conjugacy.append(maps.index(conjugate))
edges=[(vec(e['exact_u']),vec(e['exact_v'])) for e in recipe['seed_edges']]
vertices=set(p for edge in edges for p in edge)
split_edges=[]
def parameter(p,u,v):
 d=sub(v,u); t=dot(sub(p,u),d)/dot(d,d)
 return t if 0<=t<=1 and add(u,scale(d,t))==p else None
for u,v in edges:
 points=sorted((parameter(p,u,v),p) for p in vertices if parameter(p,u,v) is not None)
 split_edges.extend((points[i-1][1],points[i][1]) for i in range(1,len(points)))
seen={next(iter(vertices))}
while True:
 new=seen | {b for a,b in split_edges if a in seen} | {a for a,b in split_edges if b in seen}
 if new==seen: break
 seen=new
assert seen==vertices and len(vertices)==18 and len(split_edges)==21
# Every original seed segment is exactly partitioned by target intervals.
for u,v in edges:
 pieces=[]
 for m in recipe['exact_maps']:
  p,q=map(vec,m['edge']); a=parameter(p,u,v); b=parameter(q,u,v)
  if a is not None and b is not None: pieces.append(tuple(sorted((a,b))))
 pieces.sort()
 assert pieces and pieces[0][0]==0 and pieces[-1][1]==1
 assert all(pieces[i-1][1]==pieces[i][0] for i in range(1,len(pieces)))
def segment_origin_sq(u,v):
 d=sub(v,u); t=max(Q(0),min(Q(1),-dot(u,d)/dot(d,d)))
 p=add(u,scale(d,t)); return dot(p,p)
def perpendicular(p):
 mean=sum(p)/3; return tuple(x-mean for x in p)
origin_sq=min(segment_origin_sq(u,v) for u,v in edges)
axis_sq=min(segment_origin_sq(perpendicular(u),perpendicular(v)) for u,v in edges)
assert origin_sq==1 and axis_sq==Q(1,2)
# Every source interval has length four. For each orbit, the maximum distance
# of Γ to its source segment occurs at a seed vertex (distance is convex).
sources={tuple(map(vec,m['source_endpoints'])) for m in recipe['exact_maps']}
max_to_source=max(segment_origin_sq(sub(u,p),sub(v,p)) for u,v in sources for p in vertices)
assert max_to_source==10
# A radius-three invariant ball supplies radius 1/4 child balls.
assert all(dot(t,t)<=Q(121,16) for A,t in maps) # ||t||<=11/4
indices=recipe['certificate']['separated_subsystem_indices']
min_centres=min(dot(sub(maps[i][1],maps[j][1]),sub(maps[i][1],maps[j][1])) for a,i in enumerate(indices) for j in indices[a+1:])
assert len(indices)==36 and min_centres==Q(81,200) and min_centres>Q(1,4)
receipt={'arithmetic':'fractions.Fraction; all assertions exact','passed':True,'mapCount':117,'distinctMaps':117,'ratio':'1/12','endpointMatches':234,'orthogonalProperRotations':117,'C3ConjugacyPermutation':conjugacy,'seed':{'vertices':18,'edges':21,'components':1,'cycleRank':4,'literalIntervalCover':True},'minimumSeedOriginDistanceSquared':str(origin_sq),'minimumSeedAxisDistanceSquared':str(axis_sq),'maximumSeedToSourceIntervalDistanceSquared':str(max_to_source),'invariantRadius':'3','selectedSubsystemMaps':36,'selectedCentreMinimumSquaredDistance':str(min_centres),'selectedChildBallRadius':'1/4','analyticalConsequences':{'invariantSeedNeighborhoodRadius':'sqrt(10)/11','axisClearance':'1/sqrt(2)-sqrt(10)/11','dimensionLower':'log(36)/log(12)','dimensionUpper':'log(117)/log(12)'},'limitations':'Finite exact checks establish premises; analytical statements are justified separately in the research report. No exact dimension or complete topology classification is inferred.'}
(HERE/'exact-reference-verification.json').write_text(json.dumps(receipt,indent=2)+'\n')
print(json.dumps({k:v for k,v in receipt.items() if k!='C3ConjugacyPermutation'},indent=2))
