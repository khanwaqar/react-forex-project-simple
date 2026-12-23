export function announceAction(message: string): void {
  window.dispatchEvent(new CustomEvent('forexpulse:action-feedback', { detail: message }))
}
