import { onUnmounted } from 'vue'
import { HubConnectionBuilder, LogLevel, type HubConnection } from '@microsoft/signalr'

const ORDERS_UPDATED_EVENT = 'OrdersUpdated'

/**
 * Encapsula la suscripción al hub de SignalR de órdenes (`/hubs/kitchen-orders`)
 * y gestiona automáticamente la desconexión al desmontar el componente.
 */
export function useOrdersHub(onOrdersUpdated: () => void) {
  const apiBaseUrl = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '')
  const hubUrl = `${apiBaseUrl}/hubs/kitchen-orders`

  let hubConnection: HubConnection | null = null

  const connect = async () => {
    if (hubConnection) return

    hubConnection = new HubConnectionBuilder()
      .withUrl(hubUrl, { withCredentials: true })
      .withAutomaticReconnect()
      .configureLogging(LogLevel.Warning)
      .build()

    hubConnection.on(ORDERS_UPDATED_EVENT, onOrdersUpdated)

    try {
      await hubConnection.start()
    } catch (err) {
      console.error('No se pudo conectar al hub de órdenes:', err)
    }
  }

  const disconnect = async () => {
    if (!hubConnection) return
    hubConnection.off(ORDERS_UPDATED_EVENT, onOrdersUpdated)
    try {
      await hubConnection.stop()
    } catch (err) {
      console.error('Error al desconectar del hub de órdenes:', err)
    } finally {
      hubConnection = null
    }
  }

  onUnmounted(() => {
    void disconnect()
  })

  return {
    connect,
    disconnect,
  }
}
