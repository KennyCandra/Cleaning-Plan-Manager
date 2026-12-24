import type { Room } from '@shared/api/types'
import { useUpdateRoom } from '../../api/hooks'
import { Button } from '../../components/Button'
import { FormError } from '../../components/Form'
import { Actions, Modal } from '../../components/Modal'
import { Notice } from '../../components/Notice'
import { QrCode } from '../../components/QrCode'
import { useToast } from '../../components/useToast'

export function RegenerateModal({ room, onClose }: { room: Room; onClose(): void }) {
  const update = useUpdateRoom()
  const toast = useToast()

  const regenerate = () =>
    update.mutate(
      { id: room.id, regenerateQr: true },
      {
        onSuccess: () => {
          toast.show(`New code for ${room.name}. Print it and replace the old one.`)
          onClose()
        },
      },
    )

  return (
    <Modal title={`Regenerate the code for ${room.name}?`} onClose={onClose}>
      <div className="mb-4 flex flex-col gap-4">
        <div className="flex items-center gap-5">
          <QrCode token={room.qrToken} roomName={room.name} size={108} className="opacity-35" />
          <p className="text-fg-muted">Staff cannot confirm this room until you put up the new code.</p>
        </div>
        <Notice tone="bad">The code on the door stops working right away.</Notice>
        <FormError error={update.error} />
      </div>
      <Actions>
        <Button onClick={onClose}>Keep current code</Button>
        <Button variant="danger" onClick={regenerate} disabled={update.isPending}>
          {update.isPending ? 'Regenerating' : 'Regenerate code'}
        </Button>
      </Actions>
    </Modal>
  )
}
