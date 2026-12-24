@echo off
"%EDGELAB_NODE%" -e "process.stdout.write(process.env.EDGELAB_SSH_PASS||'')"
