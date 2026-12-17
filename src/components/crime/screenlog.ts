/* Journal affiché sur l'écran du portable (texture 3D et interface DOM).
   Module sans three.js : importable depuis l'interface 2D. */
export const LOG_LINES = [
  "$ volatility -f mem.raw windows.pslist",
  "PID   PPID  ImageFileName    Threads",
  "4     0     System           142",
  "612   4     smss.exe         2",
  "1337  988   powershell.exe   11   <!>",
  "$ sha256sum disk.img",
  "9f2c…e41a  disk.img   [OK]",
  "$ grep -i 'graph.microsoft' proxy.log",
  "22/01 03:14 POST /v1.0/users 200",
  "$ yara -r rules/ /evidence",
  "MATCH  cred_harvest  dump.zip",
  "$ timeline --from J0 --to J+3",
  "[*] 2 417 events correlated",
  "$ whoami",
  "mateo  # DFIR · OSINT",
]

/** Ligne affichée en haut de l'écran 3D : l'interface DOM reprend
    exactement le même défilement au zoom (transition invisible) */
export const screenLog = { line: 0 }
