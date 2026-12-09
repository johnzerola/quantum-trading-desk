$ErrorActionPreference='Stop'
Invoke-RestMethod -Uri 'http://127.0.0.1:8787/paper/automation' -Method Post -Headers @{Origin='http://127.0.0.1:8787'} -ContentType 'application/json' -Body '{"enabled":false}'
