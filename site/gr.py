import sys,subprocess
subprocess.run([sys.executable,"-m","pip","install","-q","--break-system-packages","gradio_client"],check=True)
from gradio_client import Client,handle_file
for n,u,f in [("animal","https://my-first-ai-image-classifier.onrender.com/","site/ui-samples/catdog.jpg"),("plant","https://plant-disease-diagnosis-alvy.onrender.com/","site/ui-samples/leaf.jpg")]:
    print("#####",n,flush=True)
    try:
        c=Client(u); print(c.view_api(return_format="str")[:900])
        r=c.predict(handle_file(f),api_name="/predict"); print("RESULT",str(r)[:500])
    except Exception as e: print("EXC",type(e).__name__,str(e)[:800])
