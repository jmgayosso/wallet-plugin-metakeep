declare module '*.vue' {
    import type {DefineComponent} from 'vue'
    const component: DefineComponent<{}, {}, any>
    export default component
}

declare module 'vue' {
    // Minimal stub for dynamic import usage
    export const createApp: any
}
