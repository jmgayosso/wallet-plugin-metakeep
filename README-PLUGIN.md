# WalletPluginMetakeep para Wharfkit

Plugin de Wharfkit para integrar MetaKeep como proveedor de wallet.

## Instalación

```bash
npm install @wharfkit/wallet-plugin-metakeep
```

## Uso

```typescript
import { WalletPluginMetakeep } from '@wharfkit/wallet-plugin-metakeep'
import { SessionKit } from '@wharfkit/session'

// Configurar el plugin
const walletPlugin = new WalletPluginMetakeep({
    appId: 'TU_METAKEEP_APP_ID',
    // Opcional: pre-configurar credenciales de usuario
    userCredentials: {
        email: 'usuario@ejemplo.com',
        jwt: 'token_opcional'
    }
})

// Crear el SessionKit con el plugin
const sessionKit = new SessionKit({
    // ... otras configuraciones
    walletPlugins: [walletPlugin]
})

// Usar el SessionKit normalmente
const session = await sessionKit.login()
```

## Características

- ✅ Login con MetaKeep
- ✅ Firma de transacciones
- ✅ Cache de cuentas en localStorage
- ✅ Soporte para múltiples cadenas
- ✅ Detección automática de cuentas existentes

## Opciones de Configuración

### WalletPluginOptions

- `appId` (requerido): El ID de la aplicación de MetaKeep
- `userCredentials` (opcional): Credenciales del usuario
  - `email`: Email del usuario
  - `jwt`: Token JWT opcional

## Métodos

### login(context: LoginContext)

Inicia sesión con MetaKeep y devuelve el nivel de permiso a usar.

### sign(resolved: ResolvedSigningRequest, context: TransactContext)

Firma una transacción usando MetaKeep.

## Cache

El plugin utiliza `localStorage` para cachear:
- Direcciones de wallets (EOS, ETH, SOL)
- Nombres de cuentas por cadena
- Email del último usuario conectado

## Estructura de la Transacción

El plugin convierte las transacciones de Wharfkit al formato esperado por MetaKeep:

```typescript
{
    rawTransaction: {
        expiration: string,
        ref_block_num: number,
        ref_block_prefix: number,
        max_net_usage_words: number,
        max_cpu_usage_ms: number,
        delay_sec: number,
        context_free_actions: [],
        actions: [...],
        transaction_extensions: []
    },
    extraSigningData: {
        chainId: string
    }
}
```

## Desarrollo

```bash
# Instalar dependencias
npm install

# Compilar
make

# Ejecutar tests
make test

# Formatear código
make format

# Verificar código
make check
```

## Licencia

BSD-3-Clause
