"""Rational C3 Borromean IFS with peripheral connections and an open centre.

The source interval is an existing rectangle edge, not a line through zero.
All definition/acceptance arithmetic below uses Fraction. Floats are exports.
"""
from fractions import Fraction as F
from pathlib import Path
import argparse
import json
import math

HERE=Path(__file__).resolve().parent
ZERO=(F(0),)*3
I=tuple(tuple(F(i==j) for j in range(3)) for i in range(3))
G=((F(0),F(0),F(1)),(F(1),F(0),F(0)),(F(0),F(1),F(0)))
S0=((-2,-1,0),(2,-1,0))
CS=(F(0),F(-1),F(0))
CORNERS=((-2,-1,0),(2,-1,0),(2,1,0),(-2,1,0))
BRIDGE=((0,-1,0),(0,-1,-1))

def vec(v):return tuple(map(F,v))
def add(a,b):return tuple(x+y for x,y in zip(a,b))
def sub(a,b):return tuple(x-y for x,y in zip(a,b))
def mul(k,a):return tuple(k*x for x in a)
def dot(a,b):return sum(x*y for x,y in zip(a,b))
def cross(a,b):return (a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0])
def tr(a):return tuple(zip(*a))
def mv(a,b):return tuple(dot(row,b) for row in a)
def mm(a,b):return tuple(tuple(dot(row,col) for col in tr(b)) for row in a)
def det(a):return dot(a[0],cross(a[1],a[2]))
def enc(a):return [enc(x) if isinstance(x,(tuple,list)) else str(x) for x in a]
def floats(a):return [floats(x) if isinstance(x,(tuple,list)) else float(x) for x in a]

def frame(v):
    nonzero=[i for i,x in enumerate(v) if x]
    assert len(nonzero)==1,'This exact frame requires an axis-parallel segment.'
    length=abs(v[nonzero[0]]);e=mul(1/length,v)
    helper=I[min(range(3),key=lambda i:abs(e[i]))]
    w=cross(e,helper)
    return tr((e,w,cross(e,w)))

def min_segment_square(u,v,axial=False):
    """Exact squared distance to the origin, or to the (1,1,1) axis."""
    def inner(a,b):return dot(a,b)-(sum(a)*sum(b)/3 if axial else 0)
    d=sub(v,u);den=inner(d,d)
    t=max(F(0),min(F(1),-inner(u,d)/den)) if den else F(0)
    p=add(u,mul(t,d));return inner(p,p)

def construct(m=3,twist='1/2'):
    if not isinstance(m,int) or m<2:raise ValueError('Use m>=2 for the open-axis certificate.')
    q=F(twist);c=(1-q*q)/(1+q*q);s=2*q/(1+q*q)
    roll=((F(1),F(0),F(0)),(F(0),c,-s),(F(0),s,c))
    source_frame=frame(sub(vec(S0[1]),vec(S0[0])))
    r=F(1,4*m);base=[];seed=[];exact=[];maps=[]
    root_edges=[(vec(u),vec(v),'ring',i) for i,(u,v) in enumerate(zip(CORNERS,CORNERS[1:]+CORNERS[:1]))]
    root_edges.append((vec(BRIDGE[0]),vec(BRIDGE[1]),'bridge',4))
    for u,v,kind,edge_index in root_edges:
        length=sum(abs(x) for x in sub(v,u));count=int(length*m)
        Q=mm(mm(frame(sub(v,u)),roll),tr(source_frame))
        for j in range(count):
            a=add(u,mul(F(j,count),sub(v,u)));b=add(u,mul(F(j+1,count),sub(v,u)))
            t=sub(mul(F(1,2),add(a,b)),mul(r,mv(Q,CS)))
            base.append((Q,t,a,b,kind,edge_index,j))
    U=I
    for orbit in range(3):
        source=tuple(mv(U,vec(p)) for p in S0)
        for u,v,kind,edge_index in root_edges:
            seed.append({'u':floats(mv(U,u)),'v':floats(mv(U,v)),
                         'kind':kind,'orbit':orbit,'exact_u':enc(mv(U,u)),'exact_v':enc(mv(U,v))})
        for Q,t,a,b,kind,edge_index,piece in base:
            V=mm(mm(U,Q),tr(U));tt=mv(U,t);aa=mv(U,a);bb=mv(U,b)
            assert mm(V,tr(V))==I and det(V)==1
            assert add(mul(r,mv(V,source[0])),tt)==aa
            assert add(mul(r,mv(V,source[1])),tt)==bb
            maps.append({'r':float(r),'R':floats(V),'t':floats(tt),'kind':kind,'orbit':orbit,
                         'edge':[floats(aa),floats(bb)],'source_endpoints':floats(source),
                         'seed_edge':edge_index,'piece':piece})
            exact.append({'r':str(r),'R':enc(V),'t':enc(tt),'source_endpoints':enc(source),
                          'edge':enc((aa,bb)),'kind':kind,'orbit':orbit})
        U=mm(G,U)
    # Literal source coverage: the first long edge is S0; its 4m images tile it.
    assert len(base)==13*m and len(maps)==39*m
    assert [exact[j]['edge'] for j in range(4*m)]==[
        enc((add(vec(S0[0]),(F(j,m),0,0)),add(vec(S0[0]),(F(j+1,m),0,0)))) for j in range(4*m)]
    # Exact C3 conjugation closure, including source assignment.
    for k in range(3):
        for j in range(len(base)):
            a=exact[k*len(base)+j];b=exact[((k+1)%3)*len(base)+j]
            A=tuple(tuple(map(F,row)) for row in a['R']);t=vec(a['t'])
            assert enc(mm(mm(G,A),tr(G)))==b['R'] and enc(mv(G,t))==b['t']
    e=[(vec(x['exact_u']),vec(x['exact_v'])) for x in seed]
    origin2=min(min_segment_square(u,v) for u,v in e)
    axial2=min(min_segment_square(u,v,True) for u,v in e)
    # Distance to S0 is convex on each segment, hence maximized at an endpoint.
    D2=max((p[1]+1)**2+p[2]**2+max(abs(p[0])-2,0)**2 for edge in e for p in edge)
    assert origin2==1 and axial2==F(1,2) and D2==10
    assert 20<(4*m-1)**2  # sqrt(10)/(4m-1) < 1/sqrt(2)
    N=len(maps);delta=math.sqrt(10)/(4*m-1)
    root=math.log(N)/math.log(4*m)
    ident=f'open-center-m{m}-q{str(q).replace("/","_")}'
    certificate={'arithmetic':'Exact rational coordinates and affine maps; displayed decimals are exports.',
        'map_count':N,'common_ratio':str(r),'orthogonality_and_determinant':'exactly verified for all maps',
        'source_endpoint_images':'exactly verified for all maps','source_interval_cover':'4m consecutive source-edge tiles per C3 orbit',
        'C3_conjugacy':'exactly verified for all maps','seed_min_origin_distance_squared':str(origin2),
        'seed_min_axis_distance_squared':str(axial2),'max_seed_distance_to_source_squared':str(D2),
        'invariant_neighborhood_radius':f'sqrt(10)/{4*m-1}',
        'invariant_neighborhood_radius_numeric':delta,
        'empty_origin_ball_radius':f'1-sqrt(10)/{4*m-1}',
        'empty_origin_ball_radius_numeric':1-delta,
        'empty_axial_cylinder_radius':f'1/sqrt(2)-sqrt(10)/{4*m-1}',
        'empty_axial_cylinder_radius_numeric':1/math.sqrt(2)-delta,
        'hausdorff_lower_bound':1,'hausdorff_upper_bound_expression':f'log({N})/log({4*m})',
        'hausdorff_upper_bound_numeric':root,'two_power_cover_sum':str(N*r*r),'three_power_cover_sum':str(N*r*r*r),
        'path_connected':'Analytic proof in OPEN_CENTER.md; the finite seed graph has three peripheral joins.',
        'central_maps':0,'axis_maps':0,'seed_bridge_count':3,'seed_bridge_lengths':['1']*3,
        'historical_novelty':'not established','assouad_dimension':'not established for this variant'}
    if m==3:
        assert 117**12<12**23
        certificate['hausdorff_strict_upper_bound']='23/12'
        certificate['strict_bound_integer_certificate']={'left_117_power_12':str(117**12),'right_12_power_23':str(12**23)}
        # A strongly separated 36-map subsystem gives a nontrivial lower bound.
        selected_base={(x,y,F(0)) for x in [F(-3,2),F(-1,2),F(1,2),F(3,2)] for y in [F(-1),F(1)]}
        selected_base|={(x,y,F(0)) for x in [F(-2),F(2)] for y in [F(-1,2),F(1,2)]}
        selected=set(selected_base)
        selected|={mv(G,p) for p in selected_base}|{mv(mm(G,G),p) for p in selected_base}
        chosen=[i for i,x in enumerate(exact) if mul(F(1,2),add(vec(x['edge'][0]),vec(x['edge'][1]))) in selected]
        assert len(chosen)==36
        centres=[vec(exact[i]['t']) for i in chosen]
        minsep2=min(dot(sub(a,b),sub(a,b)) for i,a in enumerate(centres) for b in centres[i+1:])
        # K is inside B(0,3): sqrt(5)<9/4 and delta<1/3.
        assert F(5)<F(9,4)**2 and F(10)<F(11,3)**2
        assert minsep2>(6*r)**2
        assert 36**5>12**7
        certificate.update(hausdorff_lower_bound_expression='log(36)/log(12)',
            hausdorff_lower_bound_numeric=math.log(36)/math.log(12),hausdorff_strict_lower_bound='7/5',
            separated_subsystem_indices=chosen,separated_affine_centre_min_distance_squared=str(minsep2),
            separated_child_cover_ball_radius='1/4',
            lower_bound_integer_certificate={'left_36_power_5':str(36**5),'right_12_power_7':str(12**7)})
    if N*r*r<1:certificate['topological_dimension']=1
    return {'id':ident,'name':'Open-centre Borromean continuum',
        'definition':{'source_endpoints':floats(tuple(map(vec,S0))),'source_midpoint':floats(CS),
          'symmetry_generator':floats(G),'symmetry_order':3,'subdivisions':m,'edge_twist_half_tangent':str(q),
          'rectangle_corners':list(CORNERS),'bridge':list(BRIDGE),
          'source_rule':'Map i in orbit j uses G^j S0 as its retained source edge.',
          'central_overlap':False,'axis_maps':False},
        'seed_edges':seed,'maps':maps,'exact_maps':exact,'certificate':certificate,
        'screen':{'similarity_dimension_upper_bound':root,'volume_cover_sum':float(N*r**3),
          'invariant_ball_radius':math.sqrt(5)+delta,
          'invariant_region':'delta-neighborhood of the retained graph; the ball is a convenient outer bound'}}

def export_aifs(d):
    """Exact affine export following the repository's existing IFStile syntax."""
    lines=['# Open-centre connected Borromean continuum. Exact rational coefficients.',
           '# Native IFStile import not tested for this new file.',
           '@OpenCentreC3',f'$n=Open Centre C3 - {len(d["maps"])} rational similarities','$dim=3']
    for i,x in enumerate(d['exact_maps']):
        r=F(x['r']);linear=[str(r*F(v)) for row in x['R'] for v in row]
        lines.append(f'f{i}=['+','.join(x['t'])+']*['+','.join(linear)+']')
    lines+=['$camera=[[4,-6,4],[0,0,0],[0,0,1],36]',
            'K=('+'|'.join(f'f{i}' for i in range(len(d['maps'])))+')*K','']
    return '\n'.join(lines)

def main():
    ap=argparse.ArgumentParser();ap.add_argument('--m',type=int,nargs='+',default=[2,3])
    ap.add_argument('--twist',default='1/2');args=ap.parse_args()
    for m in args.m:
        d=construct(m,args.twist);p=HERE/(d['id']+'.json')
        p.write_text(json.dumps(d,indent=2)+'\n',encoding='utf-8',newline='\n')
        p.with_suffix('.aifs').write_text(export_aifs(d),encoding='utf-8',newline='\n')
        print(json.dumps({'file':str(p),'maps':len(d['maps']),**d['certificate']}))

if __name__=='__main__':main()
