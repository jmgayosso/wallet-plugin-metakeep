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
import accountCreation from './utils/account-creation.vue'

interface WalletPluginOptions {
    appId: string
    userCredentials?: {
        email: string
        jwt?: string
    }
    executeRecaptchaRequest?: (action: string) => Promise<string>
    accountCreationEndpoint?: string
    chainName?: string,
    accountNameSuffix?: string
}

type WebRendererWithAppendDialog = {
    appendDialog?: (args: {
        title?: string
        subtitle?: string
        render: (container: HTMLElement) => void
    }) => void | (() => void)
}

const Logo =
    "data:image/svg+xml,%3C%3Fxml version='1.0' %3F%3E%3Csvg height='24' version='1.1' width='24' xmlns='http://www.w3.org/2000/svg' xmlns:cc='http://creativecommons.org/ns%23' xmlns:dc='http://purl.org/dc/elements/1.1/' xmlns:rdf='http://www.w3.org/1999/02/22-rdf-syntax-ns%23'%3E%3Cg transform='translate(0 -1028.4)'%3E%3Cpath d='m3 1030.4c-1.1046 0-2 0.9-2 2v7 2 7c0 1.1 0.8954 2 2 2h9 9c1.105 0 2-0.9 2-2v-7-2-7c0-1.1-0.895-2-2-2h-9-9z' fill='%232c3e50'/%3E%3Cpath d='m3 1049.4c-1.1046 0-2-0.9-2-2v-7-2-3h22v3 2 7c0 1.1-0.895 2-2 2h-9-9z' fill='%2334495e'/%3E%3Cpath d='m4 1032.9v1.1l2 2.4-2 2.3v1.1l3-3.4-3-3.5z' fill='%23ecf0f1'/%3E%3Cpath d='m3 2c-1.1046 0-2 0.8954-2 2v7 2 3h22v-3-2-7c0-1.1046-0.895-2-2-2h-9-9z' fill='%2334495e' transform='translate(0 1028.4)'/%3E%3Cpath d='m4 5.125v1.125l3 1.75-3 1.75v1.125l5-2.875-5-2.875zm5 4.875v1h5v-1h-5z' fill='%23ecf0f1' transform='translate(0 1028.4)'/%3E%3C/g%3E%3C/svg%3E"

const ACCOUNT_CREATION_STYLE_ID = 'account-creation-styles'
const ACCOUNT_CREATION_STYLES = `
.cErrorLabel {
    color: #f44336;
    padding: 0px;
    margin: 0px;
}

.cInput {
    padding: 15px;
    width: auto;
    flex: 1 1 0;
    min-width: 0;
    border-radius: 8px;
    background-color: #f2f2f2;
    border: 1px solid #ccc;
    outline: none;
    transition: border-color 0.3s ease;
    color: black !important;
}

.cInput:focus {
    border-color: #2196F3;
}

.cInput-invalid {
    border: 1px solid #f44336;
}

.cInput-invalid:focus{
    border: 1px solid #f44336;
}

.cButtonsContainer {
    display: flex;
    justify-content: center;
    gap: 12px;
    flex-wrap: wrap;
    margin-top: 8px;
}

.cLabel {
    color: #666;
}

.cTitle {
    color: #333;
    font-size: 1.2rem;
    margin-top: 0px;
    margin-bottom: 10px;
}

.approveButton, .cancelButton {
    padding: 12px 20px;
    border: none;
    border-radius: 5px;
    cursor: pointer;
    transition: background-color 0.3s ease, color 0.3s ease;
}

.approveButton {
    background-color: #4CAF50;
    color: white;
}

.approveButton:hover {
    background-color: #45a049;
}

.cancelButton {
    background-color: #f44336;
    color: white;
}

.cancelButton:hover {
    background-color: #d32f2f;
}

.cButton {
    flex: 1 1 48%;
    min-width: 140px;
}

.cModal {
    position: relative;
    display: flex;
    justify-content: center;
    align-items: center;
    padding: 12px;
    background-color: transparent;
}

.cModal-content {
    background-color: white;
    padding: 20px;
    border-radius: 12px;
    box-shadow: 0 10px 40px rgba(0, 0, 0, 0.12);
    width: 100%;
    max-width: 480px;
    margin: 0 auto;
}

.cSpinner {
    width: 50px;
    height: 50px;
    border: 3px solid rgba(0, 0, 0, 0.1);
    border-top-color: #333;
    border-radius: 50%;
    animation: spin 1s linear infinite;
}

@keyframes spin {
    0% { transform: rotate(0deg); }
    100% { transform: rotate(360deg); }
}

.cCenter-container {
        width: 100%;
        display: flex;
        justify-content: center;
}

.c_row {
    display: flex;
    flex-wrap: wrap;
    margin-right: -15px;
    margin-left: -15px;
}

.cInputRow {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
}

.cSuccess {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
}

.cSuccessTitle {
    font-size: 1.2rem;
    font-weight: 600;
    color: #2e7d32;
    margin: 0;
}

.cSuccessName {
    margin: 0;
    color: #333;
}

.checkmark-circle {
    width: 80px;
    height: 80px;
    border-radius: 50%;
    border: 4px solid #4CAF50;
    display: flex;
    align-items: center;
    justify-content: center;
    animation: pop 0.4s ease;
}

.checkmark {
    width: 32px;
    height: 16px;
    border-left: 4px solid #4CAF50;
    border-bottom: 4px solid #4CAF50;
    transform: rotate(-45deg);
    animation: draw 0.5s ease forwards;
}

@keyframes draw {
    from {
        width: 0;
        height: 0;
        opacity: 0;
    }
    to {
        width: 32px;
        height: 16px;
        opacity: 1;
    }
}

@keyframes pop {
    0% { transform: scale(0.6); }
    100% { transform: scale(1); }
}

.cSuffixHint {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: 6px;
    color: #555;
    font-size: 0.9rem;
}

.cBadge {
    background-color: #eef6ff;
    color: #1a73e8;
    padding: 4px 8px;
    border-radius: 999px;
    font-weight: 600;
}

.cSuffixText {
    color: #555;
}

.cSuffixPill {
    background-color: #eef6ff;
    color: #000;
    padding: 8px 10px;
    border-radius: 10px;
    font-weight: 700;
    white-space: nowrap;
    border: 1px solid #d6e7ff;
    flex-shrink: 0;
}

.cFinalName {
    margin: 8px 0 0;
    font-size: 0.95rem;
    color: #333;
}
`

function ensureAccountCreationStyles(container: HTMLElement) {
    const root = (container?.getRootNode?.() as Document | ShadowRoot | undefined) || document
    const target = root instanceof ShadowRoot ? root : document.head
    if (!target) return

    const existing = root instanceof ShadowRoot
        ? root.querySelector(`#${ACCOUNT_CREATION_STYLE_ID}`)
        : document.getElementById(ACCOUNT_CREATION_STYLE_ID)
    if (existing) {
        existing.textContent = ACCOUNT_CREATION_STYLES
        return
    } 
    const style = document.createElement('style')
    style.id = ACCOUNT_CREATION_STYLE_ID
    style.textContent = ACCOUNT_CREATION_STYLES

    if (root instanceof ShadowRoot) {
        root.appendChild(style)
    } else {
        document.head.appendChild(style)
    }
}

let metakeep: MetaKeep | undefined

const METAKEEP_IFRAME_ID = 'metakeep-iframe'
function showMetakeepInModal(ui?: unknown): () => void {
    if (typeof document === 'undefined') return () => {}

    const renderer = ui as WebRendererWithAppendDialog
    if (!renderer?.appendDialog || typeof renderer.appendDialog !== 'function') {
        return () => {}
    }

    const cleanupFns: Array<() => void> = []

    const styleId = 'metakeep-iframe-override'
    if (!document.getElementById(styleId)) {
        const style = document.createElement('style')
        style.id = styleId
        style.textContent = `#${METAKEEP_IFRAME_ID}{height:auto !important;}`
        document.head.appendChild(style)
        cleanupFns.push(() => style.remove())
    }

    const render = (container: HTMLElement) => {
        container.innerHTML = ''
        container.style.display = 'flex'
        container.style.flexDirection = 'row'
        container.style.minHeight = '400px'

        let styleObserver: MutationObserver | null = null

        const moveIframeIntoContainer = () => {
            const frames = Array.from(
                document.querySelectorAll(`#${METAKEEP_IFRAME_ID}`)
            ) as HTMLIFrameElement[]
            const frame = frames[frames.length - 1] || null
            if (!frame) return

            if (frames.length > 1) {
                frames.slice(0, -1).forEach((f) => f.remove())
            }

            frame.style.removeProperty('height')
            frame.style.setProperty('height', 'auto', 'important')
            frame.style.height = 'auto'

            if (frame.parentElement !== container) {
                container.appendChild(frame)
                frame.style.border = 'none'
            }

            if (!styleObserver) {
                styleObserver = new MutationObserver(() => {
                    const inlineHeight = frame.style.height
                    if (inlineHeight === '' || inlineHeight === 'auto') {
                        return
                    }
                    frame.style.removeProperty('height')
                    frame.style.setProperty('height', 'auto', 'important')
                    frame.style.height = 'auto'
                })
                styleObserver.observe(frame, {attributes: true, attributeFilter: ['style']})
                cleanupFns.push(() => {
                    styleObserver?.disconnect()
                    styleObserver = null
                })
            }
        }

        moveIframeIntoContainer()

        const observer = new MutationObserver(() => moveIframeIntoContainer())
        observer.observe(document.body, {childList: true, subtree: true})
        cleanupFns.push(() => observer.disconnect())
    }

    const close = renderer.appendDialog({
        title: 'MetaKeep',
        subtitle: 'Connecting...',
        render,
    })

    const dialogCleanup = typeof close === 'function' ? close : () => {}

    return () => {
        cleanupFns.forEach((fn) => fn())
        dialogCleanup()
    }
}

async function showAccountCreationDialog(
    ui: unknown,
    props: {
        publicKey: string
        executeRecaptchaRequest?: (action: string) => Promise<string>
        accountCreationEndpoint?: string
        chainName?: string
        accountNameSuffix?: string
    }
): Promise<string> {
    if (typeof document === 'undefined') {
        throw new Error('Account creation requires a browser environment')
    }

    const renderer = ui as WebRendererWithAppendDialog
    const appendDialog = renderer?.appendDialog
    if (!appendDialog || typeof appendDialog !== 'function') {
        throw new Error('Account creation UI is not available (appendDialog missing)')
    }

    const [{createApp}] = await Promise.all([import('vue')])

    return new Promise((resolve, reject) => {
        let cleanup = () => {}
        let app: any

        const render = (container: HTMLElement) => {
            container.innerHTML = ''
            container.style.display = 'flex'
            container.style.flexDirection = 'column'
            container.style.width = '100%'

            ensureAccountCreationStyles(container)

            const host = document.createElement('div')
            host.style.width = '100%'
            container.appendChild(host)

            app = createApp(accountCreation, {
                onCancel: () => {
                    cleanup()
                    reject('User closed account creation dialog.')
                },
                onCreateAccount: (accountName: string) => {
                    cleanup()
                    resolve(accountName)
                },
                executeRecaptchaRequest: props.executeRecaptchaRequest,
                publicKey: props.publicKey,
                accountCreationEndpoint: props.accountCreationEndpoint,
                chainName: props.chainName,
                accountNameSuffix: props.accountNameSuffix ?? ''
            })

            app.mount(host)
        }

        const close = appendDialog({
            title: props.chainName ? `${props.chainName} account` : 'Create account',
            subtitle: 'Account creation',
            render,
        })

        cleanup = () => {
            if (app?.unmount) app.unmount()
            if (typeof close === 'function') close()
        }
    })
}

export class WalletPluginMetakeep extends AbstractWalletPlugin implements WalletPlugin {
    readonly appId: string
    userCredentials: {email: string; jwt?: string}
    private currentContext?: LoginContext
    private executeRecaptchaRequest?: (action: string) => Promise<string>
    private accountCreationEndpoint?: string
    private chainName?: string
    private accountNameSuffix?: string

    constructor(options?: WalletPluginOptions) {
        super()

        if (!options?.appId) {
            throw new Error('WalletPluginMetakeep: appId is required in options')
        }
        this.appId = options.appId
        this.userCredentials = options.userCredentials || {email: '', jwt: ''}
        this.executeRecaptchaRequest = options.executeRecaptchaRequest
        this.accountCreationEndpoint = options.accountCreationEndpoint
        this.chainName = options.chainName
        this.accountNameSuffix = options.accountNameSuffix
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

    async clean(): Promise<void> {
        metakeepCache.setLogged(null)
        metakeepCache.cleanCache()
        metakeep = undefined
        this.userCredentials = {email: '', jwt: ''}
        console.log('[MetaKeep] Clean: done')
    }

    setUserCredentials(credentials: {email: string; jwt?: string}) {
        this.userCredentials = credentials
        metakeepCache.setLogged(credentials.email)
        console.log('[MetaKeep] User credentials set for:', credentials.email)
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

        const cachedAccounts = metakeepCache.getAccountNames(this.userCredentials.email, chainId)
        if (cachedAccounts.length > 0 && cachedAccounts[0]) {
            return cachedAccounts[0]
        }

        const publicKey = wallet.eosAddress
        metakeepCache.addCredentials(this.userCredentials.email, wallet)

        const readEndpoints = this.currentContext?.chain?.url ? [this.currentContext.chain.url] : []
        if (readEndpoints.length === 0) {
            throw new Error('No RPC endpoints available')
        }

        const response = await getAccountsByKeys(publicKey, readEndpoints)
        const uniqueAccountNames = getUniqueAccountNames(response.accounts)

        const accountName = uniqueAccountNames[0] || (await this.createAccount(publicKey))

        metakeepCache.addAccountName(this.userCredentials.email, chainId, accountName)
        metakeepCache.saveCache()
        return accountName
    }

    private async createAccount(publicKey: string): Promise<string> {
        if (typeof document === 'undefined') {
            throw new Error('Account creation requires a browser environment')
        }

        try {
            const createdAccount = await showAccountCreationDialog(this.currentContext?.ui, {
                publicKey,
                executeRecaptchaRequest: this.executeRecaptchaRequest,
                accountCreationEndpoint: this.accountCreationEndpoint,
                chainName: this.chainName,
                accountNameSuffix: this.accountNameSuffix,
            })
            // Show message to user about successful account creation
            this.currentContext?.ui.prompt({
                title: 'Account created successfully',
                body: 'Account created successfully: ' + createdAccount,
                elements: [],
            })

            return createdAccount
        } catch (e) {
            console.error('Error trying to create account, please try again.', e)
            throw new Error('Error trying to create account, please try again.')
        }
    }

    private ensureMetakeep(): MetaKeep {
        if (metakeep) return metakeep
        const email = this.userCredentials.email || undefined
        metakeep = new MetaKeep({
            appId: this.appId,
            user: email ? {email} : undefined,
        })
        return metakeep
    }

    /**
     * Handles the login process with MetaKeep.
     */
    private async handleLogin(context: LoginContext): Promise<WalletPluginLoginResponse> {
        const email = this.userCredentials.email || undefined

        const detachModal = showMetakeepInModal(context.ui)

        const metakeep = this.ensureMetakeep()

        try {
            const wallet = await metakeep.getWallet()
            
            console.log('MetaKeep wallet obtained:', wallet)
            const userEmail = email || wallet.wallet.user?.email || wallet.user?.email || ''
            console.log('MetaKeep user email:', userEmail)
            
            if (!userEmail) {
                throw new Error('No user email available from MetaKeep')
            }

            this.setUserCredentials({
                email: userEmail,
            })

            const chainId = context.chain?.id.toString() || ''
            if (!chainId) {
                throw new Error('Chain ID not available in context')
            }

            const accountName = await this.resolveAccountName(wallet.wallet, chainId)
            const permission = 'active'

            return {
                chain: Checksum256.from(chainId),
                permissionLevel: PermissionLevel.from(`${accountName}@${permission}`),
            }
        } catch (error: any) {
            const status = error?.status || error?.code
            if (status === 'USER_REQUEST_DENIED') {
                console.warn('[MetaKeep] Login denied by user')
                throw new Error('Login denied by user')
            }
            if (status === 'OPERATION_CANCELLED') {
                console.warn('[MetaKeep] Login cancelled')
                throw new Error('Login cancelled')
            }

            const message = error?.response?.data || error?.message || 'Unknown error during login'
            console.log('Login error details:', error)
            throw new Error(`MetaKeep login failed: ${message}`)
        }
        finally {
            detachModal()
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
        const metakeep = this.ensureMetakeep()

        try {
            const transaction = resolved.transaction
            const mapActionData = (data: any) => {
                if (data?.toJSON) return data.toJSON()
                if (data && typeof data === 'object' && 'hexString' in data) return data.hexString
                return typeof data === 'string' ? data : String(data ?? '')
            }

            const actions = transaction.actions.map((action) => ({
                account: action.account.toString(),
                name: action.name.toString(),
                authorization: action.authorization.map((auth) => ({
                    actor: auth.actor.toString(),
                    permission: auth.permission.toString(),
                })),
                data: mapActionData(action.data),
            }))

            const completeTransaction = {
                rawTransaction: {
                    expiration: transaction.expiration.toString(),
                    ref_block_num: Number((transaction.ref_block_num as any).toString()),
                    ref_block_prefix: Number((transaction.ref_block_prefix as any).toString()),
                    max_net_usage_words: Number((transaction as any).max_net_usage_words ?? 0),
                    max_cpu_usage_ms: Number((transaction as any).max_cpu_usage_ms ?? 0),
                    delay_sec: Number((transaction as any).delay_sec ?? 0),
                    context_free_actions: (transaction as any).context_free_actions ?? [],
                    actions,
                    transaction_extensions: (transaction as any).transaction_extensions ?? [],
                },
                extraSigningData: {
                    chainId: context.chain.id.toString(),
                },
            }

            const signResult = await metakeep.signTransaction(completeTransaction, 'Sign this transaction')

            return {
                signatures: [Signature.from(signResult.signature)],
            }
        } catch (error: any) {
            const message = error?.message || 'Unknown error during signing'
            throw new Error(`Transaction signing failed: ${message}`)
        }
    }
}
