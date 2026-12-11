/** Relative position of the block among the other runtime contexts. */
const CONTEXT_ORDER = 760;
/** Register the context contribution when a prompt registry exists. */
export function registerContextContribution(context, store) {
    context.inject(['systemPrompt'], (prompted) => {
        const systemPrompt = prompted.systemPrompt;
        if (systemPrompt === undefined)
            return;
        prompted.effect(() => systemPrompt.context({
            name: 'note-board',
            order: CONTEXT_ORDER,
            text: () => {
                const data = store.snapshot();
                if (!data.settings.autoInjectContext)
                    return '';
                return store.contextBlock().text;
            },
        }), 'note-board: prompt context');
    });
}
