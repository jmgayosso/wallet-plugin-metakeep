// utils/metakeep-cache.ts

interface WalletData {
    eosAddress: string
    solAddress: string
    ethAddress: string
}

interface ChainData {
    accounts: string[]
}

interface CacheData {
    wallet: WalletData
    chains: Record<string, ChainData>
    [chainId: string]: any
}

class MetakeepCache {
    private cache: Record<string, CacheData> = {}
    private logged: string | null = null
    private mails: string[] = []

    constructor() {
        this.loadCache()
    }

    loadCache() {
        try {
            if (typeof window !== 'undefined' && window.localStorage) {
                const cachedData = window.localStorage.getItem('metakeep.data')
                if (cachedData) {
                    this.cache = JSON.parse(cachedData)
                }
                this.logged = window.localStorage.getItem('metakeep.logged')
                this.mails = Object.keys(this.cache)
            }
        } catch (error) {
            console.error('Error loading Metakeep cache:', error)
        }
    }

    saveCache() {
        try {
            if (typeof window !== 'undefined' && window.localStorage) {
                window.localStorage.setItem('metakeep.data', JSON.stringify(this.cache))
                if (this.logged) {
                    window.localStorage.setItem('metakeep.logged', this.logged)
                } else {
                    window.localStorage.removeItem('metakeep.logged')
                }
            }
        } catch (error) {
            console.error('Error saving Metakeep cache:', error)
        }
    }

    assertCache(email: string, chainId?: string) {
        if (!this.cache[email]) {
            this.cache[email] = {
                wallet: {
                    eosAddress: '',
                    solAddress: '',
                    ethAddress: '',
                },
                chains: {},
            }
        }
        if (chainId) {
            try {
                if (!this.cache[email][chainId]) {
                    this.cache[email][chainId] = {
                        accounts: [],
                    }
                }
            } catch (e) {
                console.error(e)
            }
        }
    }

    getMails(): string[] {
        return Object.keys(this.cache)
    }

    getEosAddress(email: string): string {
        this.assertCache(email)
        return this.cache[email]?.wallet?.eosAddress ?? ''
    }

    getSolAddress(email: string): string {
        this.assertCache(email)
        return this.cache[email]?.wallet?.solAddress ?? ''
    }

    getEthAddress(email: string): string {
        this.assertCache(email)
        return this.cache[email]?.wallet?.ethAddress ?? ''
    }

    getAccountNames(email: string, chainId: string): string[] {
        this.assertCache(email, chainId)
        return this.cache[email]?.[chainId]?.accounts ?? []
    }

    getLogged(): string | null {
        return this.logged
    }

    // Setters --------------
    addAccountName(email: string, chainId: string, accountName: string) {
        this.assertCache(email, chainId)
        if (!this.cache[email][chainId].accounts.includes(accountName)) {
            this.cache[email][chainId].accounts.push(accountName)
        }
        this.saveCache()
    }

    addCredentials(email: string, wallet: WalletData) {
        this.assertCache(email)
        this.cache[email].wallet = wallet
        this.saveCache()
    }

    setLogged(email: string | null) {
        if (email) {
            this.assertCache(email)
        }
        this.logged = email
        this.saveCache()
    }

    cleanCache() {
        if (typeof window !== 'undefined' && window.localStorage) {
            window.localStorage.removeItem('account')
            window.localStorage.removeItem('metakeep.data')
            window.localStorage.removeItem('loglevel')
            window.localStorage.removeItem('returning')
        }
    }
}

export const metakeepCache = new MetakeepCache()
