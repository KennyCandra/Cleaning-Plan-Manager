import { signOut } from '../auth/session'
import { Button } from './Button'
import { Actions, Modal } from './Modal'
import { useToast } from './useToast'

export function SignOutModal({ onClose }: { onClose(): void }) {
  const toast = useToast()
  const confirm = () => {
    signOut()
    toast.show('Signed out')
  }
  return (
    <Modal title="Sign out?" description="You need to sign in again to come back." onClose={onClose}>
      <Actions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="danger" onClick={confirm}>
          Sign out
        </Button>
      </Actions>
    </Modal>
  )
}
