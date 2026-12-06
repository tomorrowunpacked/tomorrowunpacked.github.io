#!/usr/bin/env python3
"""Reproduce Tomorrow Unpacked's synthetic weight-rounding demonstration.

Requires Python >=3.9 and NumPy. No downloads, APIs or private data.
Run: OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 python3 run_experiment.py
Outputs go beside this file. This reconstructs rounded weights as float64;
it is NOT a memory, latency or language-model benchmark.
"""
import csv
import hashlib
import json
import os
from pathlib import Path
import platform
import time
import numpy as np

HERE = Path(__file__).resolve().parent
CONFIG = json.loads((HERE / 'protocol.json').read_text())
START = time.perf_counter()

def dataset(seed, n):
    x = np.random.default_rng(seed).uniform(-1, 1, (n, 2))
    y = (x[:, 1] > 0.5 * np.sin(3 * x[:, 0])).astype(np.float64)
    return x, y

def predict(x, p):
    hidden = np.tanh(x @ p['W1'] + p['b1'])
    logits = (hidden @ p['W2'] + p['b2']).reshape(-1)
    return logits

def train(seed, x, y):
    rng = np.random.default_rng(seed)
    p = dict(W1=rng.normal(0, np.sqrt(1/2), (2,16)), b1=np.zeros(16),
             W2=rng.normal(0, np.sqrt(1/16), (16,1)), b2=np.zeros(1))
    m = {k: np.zeros_like(v) for k,v in p.items()}
    v = {k: np.zeros_like(v) for k,v in p.items()}
    history = []
    for t in range(1, CONFIG['training']['epochs'] + 1):
        h = np.tanh(x @ p['W1'] + p['b1'])
        z = (h @ p['W2'] + p['b2']).reshape(-1)
        probability = 1 / (1 + np.exp(-z))
        dz = ((probability - y) / len(y)).reshape(-1, 1)
        dh = (dz @ p['W2'].T) * (1 - h*h)
        grad = dict(W2=h.T @ dz, b2=dz.sum(axis=0), W1=x.T @ dh, b1=dh.sum(axis=0))
        for k in p:
            m[k] = .9*m[k] + .1*grad[k]
            v[k] = .999*v[k] + .001*grad[k]*grad[k]
            p[k] -= .02*(m[k]/(1-.9**t))/(np.sqrt(v[k]/(1-.999**t))+1e-8)
        if t == 1 or t % 200 == 0:
            history.append({'epoch': t, 'pre_update_train_loss': float(np.mean(np.logaddexp(0,z)-y*z))})
        if time.perf_counter() - START > 120:
            raise RuntimeError('Predeclared 120 second budget exceeded; no partial result reported')
    return p, history

def quantize(p, bits):
    qmax = 2**(bits-1)-1
    out = {k: v.copy() for k,v in p.items()}
    scales = {}
    for k in ('W1','W2'):
        largest = np.max(np.abs(p[k]))
        scale = float(largest/qmax) if largest else 0.0
        out[k] = np.clip(np.rint(p[k]/scale), -qmax, qmax)*scale if scale else p[k].copy()
        scales[k] = scale
    return out, scales

def serial(p):
    return {k: v.tolist() for k,v in p.items()}

def trace(x, p):
    pre = x @ p['W1'] + p['b1']
    h = np.tanh(pre)
    terms = h * p['W2'].reshape(-1)
    logit = float(terms.sum()+p['b2'][0])
    return {'x': x.tolist(), 'input_contributions_neuron_0': (x*p['W1'][:,0]).tolist(),
            'hidden_bias_0': float(p['b1'][0]), 'hidden_pre_0': float(pre[0]),
            'hidden_0': float(h[0]), 'output_terms': terms.tolist(),
            'output_bias': float(p['b2'][0]), 'logit': logit, 'class': int(logit>=0)}

def metrics(y, base, z, seed, label, near):
    b = base>=0; q = z>=0; truth=y.astype(bool)
    changed=b!=q
    return {'seed': seed, 'precision': label, 'n': len(y),
            'correct_n': int((q==truth).sum()), 'accuracy_pct': float(100*np.mean(q==truth)),
            'changed_n': int(changed.sum()), 'disagreement_pct': float(100*np.mean(changed)),
            'near_n': int(near.sum()), 'near_changed_n': int((changed&near).sum()),
            'far_n': int((~near).sum()), 'far_changed_n': int((changed&~near).sum()),
            'wrong_to_right': int(((b!=truth)&(q==truth)).sum()),
            'right_to_wrong': int(((b==truth)&(q!=truth)).sum())}

xtr,ytr=dataset(CONFIG['dataset']['train_seed'],CONFIG['dataset']['train_n'])
xt,yt=dataset(CONFIG['dataset']['test_seed'],CONFIG['dataset']['test_n'])
axis=np.linspace(-1,1,81)
grid=np.array([[a,b] for b in axis for a in axis])
rows=[]; runs=[]; interactive={}
for seed in CONFIG['training']['initialization_seeds']:
    p,history=train(seed,xtr,ytr)
    base=predict(xt,p); near=np.abs(base)<=.5
    models={'float':p}; scales={}
    for bits in CONFIG['quantization']['bits']:
        models[str(bits)],scales[str(bits)]=quantize(p,bits)
    run={'seed':seed,'history':history,'models':{k:serial(v) for k,v in models.items()},'scales':scales}
    for label,model in models.items():
        rows.append(metrics(yt,base,predict(xt,model),seed,label,near))
    runs.append(run)
    if seed==CONFIG['visual']['representative_seed']:
        example_indices={'near':int(np.argmin(np.abs(base))),'far':int(np.argmax(np.abs(base)))}
        interactive={'seed':seed,'models':run['models'],'scales':scales,
          'grid':{'size':81,'axis':axis.tolist(),'classes':{k:(predict(grid,v)>=0).astype(int).tolist() for k,v in models.items()}},
          'examples':{name:{'test_index':idx,'truth':int(yt[idx]),'traces':{k:trace(xt[idx],v) for k,v in models.items()}} for name,idx in example_indices.items()},
          'rows':[r for r in rows if r['seed']==seed],
          'note':'Synthetic two-input classifier. Rounded weights reconstructed in float64; biases and activations unchanged. Seed 7 preselected.'}
summary=[]
for label in ['float']+[str(b) for b in CONFIG['quantization']['bits']]:
    group=[r for r in rows if r['precision']==label]
    summary.append({'precision':label, **{metric:{'mean':float(np.mean([r[metric] for r in group])), 'min':min(r[metric] for r in group), 'max':max(r[metric] for r in group)} for metric in ['accuracy_pct','disagreement_pct']},
       'near_n_pooled':sum(r['near_n'] for r in group),'near_changed_n_pooled':sum(r['near_changed_n'] for r in group),
       'far_n_pooled':sum(r['far_n'] for r in group),'far_changed_n_pooled':sum(r['far_changed_n'] for r in group)})
# Store exact binary64 inputs and outcomes as JSON; values are synthetic and public-safe.
results={'protocol':CONFIG,'runs':runs,'rows':rows,'summary':summary,
         'test_data':{'x':xt.tolist(),'y':yt.astype(int).tolist()},
         'train_data_sha256':hashlib.sha256(xtr.tobytes()+ytr.tobytes()).hexdigest(),
         'test_data_sha256':hashlib.sha256(xt.tobytes()+yt.tobytes()).hexdigest()}
for name,data in [('results.json',results),('interactive-data.json',interactive),('summary.json',summary)]:
    (HERE/name).write_text(json.dumps(data,indent=2,allow_nan=False)+'\n')
with (HERE/'metrics.csv').open('w',newline='') as f:
    writer=csv.DictWriter(f,fieldnames=list(rows[0]));writer.writeheader();writer.writerows(rows)
receipt={'python':platform.python_version(),'numpy':np.__version__,'platform':platform.system(), 'machine':platform.machine(),
 'elapsed_seconds':round(time.perf_counter()-START,3),'thread_environment':{k:os.getenv(k) for k in ['OPENBLAS_NUM_THREADS','OMP_NUM_THREADS','VECLIB_MAXIMUM_THREADS']},
 'hashes':{name:hashlib.sha256((HERE/name).read_bytes()).hexdigest() for name in ['protocol.json','run_experiment.py','results.json','metrics.csv','interactive-data.json']}}
(HERE/'run-receipt.json').write_text(json.dumps(receipt,indent=2)+'\n')
print(json.dumps({'summary':summary,'receipt':receipt},indent=2))
