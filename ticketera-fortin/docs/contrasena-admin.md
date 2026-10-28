# Contraseña de administrador

Desde la spec 002, registrar o modificar ingresos y egresos, cambiar el método de pago de una venta
y eliminar productos piden la contraseña de administrador. La define el equipo para cada caja; el
encargado la usa, pero no la puede cambiar desde la app.

## Dónde está

En `%APPDATA%\ticketera-fortin\admin-password.json` de la PC de la caja. Ese archivo **no tiene la
contraseña**: tiene un resumen (hash scrypt) que no se puede revertir, firmado con la clave privada
de licencias. Sin esa clave nadie puede fabricar un archivo válido; si alguien lo borra o lo
modifica, la app no acepta ninguna contraseña ("Falta configurar la contraseña de administrador")
hasta que el equipo vuelva a ponerlo.

## Definirla o cambiarla

En la PC del equipo (la que tiene `private.pem`, la misma de las licencias):

```powershell
node tools/admin/set-password.mjs C:\ruta\segura\private.pem C:\temp\caja1
```

Pide la contraseña dos veces sin mostrarla (mínimo 6 caracteres) y deja
`C:\temp\caja1\admin-password.json`. Copiarlo (USB o TeamViewer) a
`%APPDATA%\ticketera-fortin\` en la caja, reemplazando el anterior. Toma efecto en la próxima
acción; no hace falta reiniciar la app. Borrar la copia de `C:\temp` después.

## Bloqueo

- Cada 5 contraseñas incorrectas se bloquea: 5 minutos la primera vez, 10 la segunda, 15 la
  tercera, y así.
- Acertar la contraseña vuelve a dar 5 intentos, pero no acorta el próximo bloqueo.
- Abrir una caja nueva vuelve todo a cero: el próximo bloqueo es de 5 minutos.
- El bloqueo sigue aunque se cierre la app, y solo corre mientras la app está abierta. Cambiar la
  hora de Windows no lo acorta.
