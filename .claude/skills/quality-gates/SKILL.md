---
name: quality-gates
description: Ejecuta los quality gates de FuelRoute ES (scripts/check.ps1, equivalente a los jobs backend y mobile de CI) y devuelve una tabla de estados con la salida real. Úsalo antes de dar por terminado un incremento o al pedir validar, pasar los checks o los quality gates.
argument-hint: "[backend|mobile]"
disable-model-invocation: false
---

# Quality gates de FuelRoute ES

1. Desde la raíz del repositorio, ejecuta con la herramienta PowerShell (timeout de 10 minutos):
   - Sin argumento: `powershell -ExecutionPolicy Bypass -File scripts/check.ps1`
   - Con `backend` o `mobile`: añade `-Only <valor>`.
2. Espera a que termine. Captura la salida completa y el código de salida (`$LASTEXITCODE`).
3. Devuelve exactamente este formato:

   ```text
   QUALITY GATES — <fecha> — rama <rama> @ <SHA corto>
   | Paso | Estado | Evidencia |
   |---|---|---|
   | backend: uv sync --locked | Verificado / Fallido / No ejecutado | <línea de resumen real> |
   ...
   Código de salida: <n>
   ```

   - El nombre de cada paso es el que imprime el resumen final del script.
   - Para un paso **Fallido**, pega debajo de la tabla las últimas 30 líneas reales de su salida en un bloque de código.
   - Los pasos posteriores a un fallo son **No ejecutado** (el script se detiene en el primer fallo).
4. Reglas:
   - Nunca marques un paso como Verificado (PASS) sin haber visto su salida real en esta ejecución.
   - No resumas ni reescribas mensajes de error: cópialos.
   - No corrijas nada por tu cuenta. Si algo falla, informa y pregunta al propietario.
   - Estos gates locales no sustituyen a la CI de GitHub; el job `security` solo corre en CI y se marca No ejecutado.
   - Antes de pegar la salida, tapa IP de la LAN, coordenadas y cualquier secreto.
