import { useState, type ComponentProps } from 'react'
import { Input } from './Form'
import { Icon } from './Icon'

/** A password that can be shown while typing it. */
export function PasswordInput(props: Omit<ComponentProps<typeof Input>, 'type' | 'look' | 'className'>) {
  const [isVisible, setIsVisible] = useState(false)
  return (
    <span className="relative flex">
      <Input type={isVisible ? 'text' : 'password'} look="auth" className="w-full pr-12 pl-3.5" {...props} />
      <button
        type="button"
        aria-label="Show password"
        aria-pressed={isVisible}
        onClick={() => setIsVisible((current) => !current)}
        className="absolute top-[5px] right-1 grid size-10 place-items-center rounded-control hover:bg-subtle"
      >
        <Icon name={isVisible ? 'eyeOff' : 'eye'} />
      </button>
    </span>
  )
}
