import h5py
import re
import json
from pathlib import Path

MODEL = Path(__file__).with_name('pneumonia_model.h5')
print(f"Inspecting {MODEL}")
if not MODEL.exists():
    print("Model file not found.")
    raise SystemExit(1)

def replace_slashes_in_obj(obj):
    if isinstance(obj, str):
        return obj.replace('/', '_')
    if isinstance(obj, list):
        return [replace_slashes_in_obj(x) for x in obj]
    if isinstance(obj, dict):
        return {k: replace_slashes_in_obj(v) for k, v in obj.items()}
    return obj

def fix_model_config(s):
    try:
        if isinstance(s, bytes):
            s = s.decode('utf-8')
    except Exception:
        return s
    try:
        data = json.loads(s)
    except Exception:
        # fallback to simple string replace if not valid JSON
        return s.replace('/', '_')

    fixed = replace_slashes_in_obj(data)
    return json.dumps(fixed)

with h5py.File(MODEL, 'r+') as f:
    # Fix model_config if present as attr
    mc = None
    if 'model_config' in f.attrs:
        mc = f.attrs['model_config']
        print('Found model_config in attrs; checking for / in names...')
        new_mc = fix_model_config(mc)
        if new_mc != mc:
            f.attrs['model_config'] = new_mc
            print('Patched model_config attribute.')
        else:
            print('No changes required in model_config attribute.')

    # Fix model_config dataset if present
    if 'model_config' in f:
        raw = f['model_config'][()]
        print('Found model_config dataset; checking...')
        new_raw = fix_model_config(raw)
        if isinstance(raw, bytes) and new_raw != raw.decode('utf-8'):
            del f['model_config']
            f.create_dataset('model_config', data=new_raw.encode('utf-8'))
            print('Patched model_config dataset.')
        elif isinstance(raw, str) and new_raw != raw:
            del f['model_config']
            f.create_dataset('model_config', data=new_raw)
            print('Patched model_config dataset.')
        else:
            print('No changes required in model_config dataset.')

    # Fix layer_names dataset if exists
    if 'layer_names' in f:
        try:
            arr = f['layer_names'][()]
            changed = False
            if isinstance(arr, (list, tuple)) or (hasattr(arr, '__iter__') and arr.dtype.type is not None):
                new = []
                for v in arr:
                    if isinstance(v, bytes):
                        s = v.decode('utf-8')
                        if '/' in s:
                            s2 = s.replace('/', '_')
                            new.append(s2.encode('utf-8'))
                            changed = True
                        else:
                            new.append(v)
                    else:
                        s = str(v)
                        if '/' in s:
                            new.append(s.replace('/', '_'))
                            changed = True
                        else:
                            new.append(s)
                if changed:
                    del f['layer_names']
                    f.create_dataset('layer_names', data=new)
                    print('Patched layer_names dataset.')
                else:
                    print('No changes required in layer_names dataset.')
        except Exception as e:
            print('Could not process layer_names:', e)

print('Done. Please try loading the model again.')
