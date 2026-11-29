# Host Sahayak on Google Cloud

**Use Compute Engine for the full Qwen demo.** One VM can keep inference warm, reuse downloaded model files, and retain the SQLite demo orders and refunds. A [G2 VM with an NVIDIA L4](https://docs.cloud.google.com/compute/docs/accelerator-optimized-machines#g2-vms) is the recommended starting point for live demos. A CPU VM with 4 vCPUs and 16 GB of RAM is a lower-cost starting point if slower replies are acceptable.

Choose Cloud Run when you want a managed HTTPS URL and the option to scale to zero. Each new instance loads Qwen again, and its writable filesystem is temporary. Both paths use one Uvicorn worker because conversation state lives in memory. Conversations reset when the process restarts. The current account picker is for fictional demo customers.

## Option A · Compute Engine

1. Create a Google Cloud project with billing enabled. In **Compute Engine → VM instances**, create an Ubuntu 24.04 x86-64 VM. For GPU inference, select a G2 machine such as `g2-standard-4` in a zone with L4 quota and capacity. Allocate at least 80 GB for the container image, dependencies, and model files. [Create a Linux VM](https://docs.cloud.google.com/compute/docs/instances/create-start-instance) · [GPU regions and zones](https://docs.cloud.google.com/compute/docs/gpus/gpu-regions-zones)
2. SSH into the VM. Install Docker and clone the repository.

   ```bash
   sudo apt-get update
   sudo apt-get install -y docker.io git curl
   git clone --depth 1 https://github.com/AryanMedigeri08/qwen-finetuning.git
   cd qwen-finetuning
   ```

3. On a GPU VM, install the NVIDIA driver and NVIDIA Container Toolkit. Run `nvidia-smi` to check the driver, then configure the Docker runtime. For CPU inference, skip this step. [Compute Engine GPU drivers](https://docs.cloud.google.com/compute/docs/gpus/install-drivers-gpu) · [NVIDIA Container Toolkit](https://docs.nvidia.com/datacenter/cloud-native/container-toolkit/latest/install-guide.html)

   ```bash
   sudo nvidia-ctk runtime configure --runtime=docker
   sudo systemctl restart docker
   nvidia-smi
   ```

4. Build and start the full image. The Dockerfile includes Qwen dependencies by default. On CPU, omit the `--gpus all` line. The bind mount gives the container's user write access to the VM disk. Use a separately attached disk for the source path if you want the data to outlive VM deletion. [Persistent disks](https://docs.cloud.google.com/compute/docs/disks/persistent-disks)

   ```bash
   sudo docker build -t sahayak:local .
   sudo install -d -o 1000 -g 1000 /var/lib/sahayak
   sudo docker run -d --name sahayak --restart unless-stopped \
     --gpus all \
     --mount type=bind,src=/var/lib/sahayak,dst=/app/.runtime \
     -p 127.0.0.1:8080:8080 sahayak:local
   curl --fail --retry 10 --retry-connrefused --retry-delay 1 http://127.0.0.1:8080/api/bootstrap
   ```

5. For a private test, run the following from a terminal with Google Cloud CLI access, then open `http://localhost:8080` in your browser. Replace the VM name and zone.

   ```bash
   gcloud compute ssh VM_NAME --zone ZONE -- -N -L 8080:127.0.0.1:8080
   ```

6. For a public URL, reserve a static external IP, point a domain at it, and allow inbound TCP ports 80 and 443 to this VM. Install Caddy on the VM, use the following configuration in `/etc/caddy/Caddyfile`, and reload it with `sudo systemctl reload caddy`. Keep the application port bound to loopback. Caddy handles HTTPS and forwards trace events without buffering. [Caddy installation](https://caddyserver.com/docs/install#debian-ubuntu-raspbian) · [Automatic HTTPS](https://caddyserver.com/docs/automatic-https) · [Streaming responses](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy#streaming)

   ```caddyfile
   support.example.com {
       reverse_proxy 127.0.0.1:8080 {
           flush_interval -1
       }
   }
   ```

## Option B · Cloud Run with an L4 GPU

Run these commands in **Google Cloud Shell**. Choose an L4 region with quota in your project. The example uses Singapore. The Cloud Build service account may need `roles/artifactregistry.writer` on the repository. [Cloud Run GPU requirements](https://docs.cloud.google.com/run/docs/configuring/services/gpu) · [Cloud Build and Artifact Registry permissions](https://docs.cloud.google.com/build/docs/building/store-artifacts-in-artifact-registry)

```bash
PROJECT_ID="your-project-id"
REGION="asia-southeast1"
REPO="sahayak"
IMAGE="${REGION}-docker.pkg.dev/${PROJECT_ID}/${REPO}/workspace:v1"

gcloud config set project "$PROJECT_ID"
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com
gcloud artifacts repositories create "$REPO" \
  --repository-format=docker --location="$REGION"

git clone --depth 1 https://github.com/AryanMedigeri08/qwen-finetuning.git
cd qwen-finetuning
gcloud builds submit --tag="$IMAGE" --timeout=30m .

gcloud run deploy sahayak \
  --image="$IMAGE" --region="$REGION" --port=8080 \
  --gpu=1 --gpu-type=nvidia-l4 --no-gpu-zonal-redundancy \
  --cpu=8 --memory=32Gi --no-cpu-throttling \
  --max-instances=1 --concurrency=4 --timeout=900s \
  --set-env-vars=SAHAYAK_DEMO=0 --no-allow-unauthenticated
```

Use the authenticated proxy to test the private service from a computer with Google Cloud CLI access. The signed-in account needs the Cloud Run Invoker role. Open `http://localhost:8080` after starting the proxy. [Cloud Run local proxy](https://docs.cloud.google.com/sdk/gcloud/reference/run/services/proxy)

```bash
gcloud run services proxy sahayak --project=your-project-id --region=asia-southeast1 --port=8080
```

To share the fictional demo publicly, enable public access and use the HTTPS service URL printed by Cloud Run. [Public access](https://docs.cloud.google.com/run/docs/authenticating/public)

```bash
gcloud run services update sahayak --region="$REGION" --no-invoker-iam-check
```

The deployment caps the revision at one instance for the demo workload. Cloud Run can replace it and reset both the model cache and SQLite records. To reduce idle cold starts, optionally set a minimum of one instance with `gcloud run services update sahayak --region="$REGION" --min=1`. A warm instance incurs ongoing charges. [Container filesystem](https://docs.cloud.google.com/run/docs/container-contract#filesystem) · [Minimum instances](https://docs.cloud.google.com/run/docs/configuring/min-instances)

## Verify the live trace

1. Confirm the header says **Qwen live** and open **Orchestration**.
2. Send **Refund timelines** and allow time for first-turn model download and initialization.
3. Check that classifier, Qwen, and verifier stages update before the cited answer appears.
4. Send a second question. On the same process, Qwen should stay loaded.

For a smaller local image that runs the same frontend and workflow in demo mode, build with `WITH_QWEN=0` and set `SAHAYAK_DEMO=1` when launching it.

```bash
docker build --build-arg WITH_QWEN=0 -t sahayak:demo .
docker run --rm -p 127.0.0.1:8080:8080 -e SAHAYAK_DEMO=1 sahayak:demo
```
