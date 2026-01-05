import {
    AbstractWalletPlugin,
    Checksum256,
    LoginContext,
    PermissionLevel,
    ResolvedSigningRequest,
    Signature,
    TransactContext,
    WalletPlugin,
    WalletPluginConfig,
    WalletPluginLoginResponse,
    WalletPluginMetadata,
    WalletPluginSignResponse,
} from '@wharfkit/session'

import {MetaKeep} from 'metakeep'
import {metakeepCache} from './utils/metakeep-cache.js'
import {getAccountsByKeys, getUniqueAccountNames} from './utils/accountUtils.js'

interface WalletPluginOptions {
    appId: string
    userCredentials?: {
        email: string
        jwt?: string
    }
}

const Logo =
    "data:image/svg+xml,%3C%3Fxml version='1.0' %3F%3E%3Csvg height='24' version='1.1' width='24' xmlns='http://www.w3.org/2000/svg' xmlns:cc='http://creativecommons.org/ns%23' xmlns:dc='http://purl.org/dc/elements/1.1/' xmlns:rdf='http://www.w3.org/1999/02/22-rdf-syntax-ns%23'%3E%3Cg transform='translate(0 -1028.4)'%3E%3Cpath d='m3 1030.4c-1.1046 0-2 0.9-2 2v7 2 7c0 1.1 0.8954 2 2 2h9 9c1.105 0 2-0.9 2-2v-7-2-7c0-1.1-0.895-2-2-2h-9-9z' fill='%232c3e50'/%3E%3Cpath d='m3 1049.4c-1.1046 0-2-0.9-2-2v-7-2-3h22v3 2 7c0 1.1-0.895 2-2 2h-9-9z' fill='%2334495e'/%3E%3Cpath d='m4 1032.9v1.1l2 2.4-2 2.3v1.1l3-3.4-3-3.5z' fill='%23ecf0f1'/%3E%3Cpath d='m3 2c-1.1046 0-2 0.8954-2 2v7 2 3h22v-3-2-7c0-1.1046-0.895-2-2-2h-9-9z' fill='%2334495e' transform='translate(0 1028.4)'/%3E%3Cpath d='m4 5.125v1.125l3 1.75-3 1.75v1.125l5-2.875-5-2.875zm5 4.875v1h5v-1h-5z' fill='%23ecf0f1' transform='translate(0 1028.4)'/%3E%3C/g%3E%3C/svg%3E"

let metakeep: MetaKeep | undefined

export class WalletPluginMetakeep extends AbstractWalletPlugin implements WalletPlugin {
    readonly appId: string
    userCredentials: {email: string; jwt?: string}
    private currentContext?: LoginContext

    constructor(options?: WalletPluginOptions) {
        super()

        if (!options?.appId) {
            throw new Error('WalletPluginMetakeep: appId is required in options')
        }
        this.appId = options.appId
        this.userCredentials = options.userCredentials || {email: '', jwt: ''}
    }

    /**
     * The logic configuration for the wallet plugin.
     */
    readonly config: WalletPluginConfig = {
        requiresChainSelect: false,
        requiresPermissionSelect: false,
    }
    /**
     * The metadata for the wallet plugin to be displayed in the user interface.
     */
    readonly metadata: WalletPluginMetadata = WalletPluginMetadata.from({
        name: 'MetaKeep',
        description: 'MetaKeep wallet integration for Wharfkit',
        logo: Logo,
        homepage: 'https://metakeep.xyz',
        download: 'https://metakeep.xyz',
    })
    /**
     * A unique string identifier for this wallet plugin.
     *
     * It's recommended this is all lower case, no spaces, and only URL-friendly special characters (dashes, underscores, etc)
     */
    get id(): string {
        return 'wallet-plugin-metakeep'
    }
    /**
     * Performs the wallet logic required to login and return the chain and permission level to use.
     *
     * @param context LoginContext
     * @returns Promise<WalletPluginLoginResponse>
     */
    async login(context: LoginContext): Promise<WalletPluginLoginResponse> {
        this.currentContext = context
        return this.handleLogin(context)
    }

    setUserCredentials(credentials: {email: string; jwt?: string}) {
        this.userCredentials = credentials
        metakeepCache.setLogged(credentials.email)
    }

    /**
     * Resolves the account name for the given wallet and chain.
     * Checks cache first, then queries the blockchain for accounts by public key.
     */
    private async resolveAccountName(wallet: any, chainId: string): Promise<string> {
        if (!metakeep) {
            throw new Error('MetaKeep is not initialized')
        }
        if (!this.userCredentials.email) {
            throw new Error('No account email')
        }

        // Check cache for existing account name
        const cachedAccounts = metakeepCache.getAccountNames(this.userCredentials.email, chainId)
        if (cachedAccounts.length > 0 && cachedAccounts[0]) {
            return cachedAccounts[0]
        }

        // Get public key and cache wallet credentials
        const publicKey = wallet.eosAddress
        metakeepCache.addCredentials(this.userCredentials.email, wallet)

        try {
            // Get the RPC endpoints from the context
            const readEndpoints = this.currentContext?.chain?.url
                ? [this.currentContext.chain.url]
                : []

            if (readEndpoints.length === 0) {
                throw new Error('No RPC endpoints available')
            }

            // Try to get the account name from the public key
            const response = await getAccountsByKeys(publicKey, readEndpoints)
            const uniqueAccountNames = getUniqueAccountNames(response.accounts)

            let accountName: string
            if (uniqueAccountNames.length > 0) {
                accountName = uniqueAccountNames[0]
            } else {
                // Account doesn't exist - in a real implementation you would create it
                // For now, we'll throw an error
                throw new Error(
                    `No account found for public key ${publicKey}. Please create an account first.`
                )
            }

            metakeepCache.addAccountName(this.userCredentials.email, chainId, accountName)
            metakeepCache.saveCache()
            return accountName
        } catch (error) {
            throw error
        }
    }

    /**
     * Handles the login process with MetaKeep.
     */
    private async handleLogin(context: LoginContext): Promise<WalletPluginLoginResponse> {
        const email = this.userCredentials.email || undefined

        // Initialize MetaKeep SDK
        metakeep = new MetaKeep({
            appId: this.appId,
            user: email ? {email} : undefined,
        })

        try {
            // Get wallet credentials from MetaKeep
            const wallet = await metakeep.getWallet()
            
            // Get user email from wallet or use provided email
            const userEmail = email || wallet.wallet.user?.email || wallet.user?.email || ''
            
            if (!userEmail) {
                throw new Error('No user email available from MetaKeep')
            }

            // Update user credentials
            this.setUserCredentials({
                email: userEmail,
            })

            // Get chain ID from context
            const chainId = context.chain?.id.toString() || ''
            if (!chainId) {
                throw new Error('Chain ID not available in context')
            }

            // Resolve account name
            const accountName = await this.resolveAccountName(wallet.wallet, chainId)
            const permission = 'active'

            // Return login response
            return {
                chain: Checksum256.from(chainId),
                permissionLevel: PermissionLevel.from(`${accountName}@${permission}`),
            }
        } catch (error: any) {
            const message = error?.response?.data || error?.message || 'Unknown error during login'
            throw new Error(`MetaKeep login failed: ${message}`)
        }
    }
    /**
     * Performs the wallet logic required to sign a transaction and return the signature.
     *
     * @param resolved ResolvedSigningRequest
     * @param context TransactContext
     * @returns Promise<WalletPluginSignResponse>
     */
    async sign(
        resolved: ResolvedSigningRequest,
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        context: TransactContext
    ): Promise<WalletPluginSignResponse> {
        if (!metakeep) {
            throw new Error('MetaKeep is not initialized. Please login first.')
        }

        try {
            const transaction = resolved.transaction

            // Convert actions to MetaKeep format
            const actions = transaction.actions.map((action) => {
                const actionData: any = action.data
                
                // Extract hex string from Wharfkit Bytes object
                const dataHex =
                    actionData && typeof actionData === 'object' && 'hexString' in actionData
                        ? actionData.hexString
                        : typeof actionData === 'string'
                        ? actionData
                        : String(actionData || '')

                return {
                    account: action.account.toString(),
                    name: action.name.toString(),
                    authorization: action.authorization.map((auth) => ({
                        actor: auth.actor.toString(),
                        permission: auth.permission.toString(),
                    })),
                    data: dataHex,
                }
            })

            // Compose the complete transaction object for MetaKeep
            const completeTransaction = {
                rawTransaction: {
                    expiration: transaction.expiration.toString(),
                    ref_block_num:
                        typeof transaction.ref_block_num === 'number'
                            ? transaction.ref_block_num
                            : (transaction.ref_block_num as any).toNumber(),
                    ref_block_prefix:
                        typeof transaction.ref_block_prefix === 'number'
                            ? transaction.ref_block_prefix
                            : (transaction.ref_block_prefix as any).toNumber(),
                    max_net_usage_words: 0,
                    max_cpu_usage_ms: 0,
                    delay_sec: 0,
                    context_free_actions: [],
                    actions,
                    transaction_extensions: [],
                },
                extraSigningData: {
                    chainId: context.chain.id.toString(),
                },
            }

            // Sign the transaction using MetaKeep
            const signResult = await metakeep.signTransaction(
                completeTransaction,
                'Sign this transaction'
            )

            // Extract signature from MetaKeep response
            const signature = Signature.from(signResult.signature)

            return {
                signatures: [signature],
            }
        } catch (error: any) {
            const message = error?.message || 'Unknown error during signing'
            throw new Error(`Transaction signing failed: ${message}`)
        }
    }
}
