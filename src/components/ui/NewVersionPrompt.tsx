import ConfirmModal from './ConfirmModal'
import { useNewVersion } from '../../hooks/useNewVersion'

/**
 * "A new version of Pixel Alpha is ready" — shown when the site was updated
 * while this tab was open (`useNewVersion`), so nobody keeps reading figures
 * from an old build. It stays until the page is reloaded; "Later" hides it
 * for 15 minutes, because reloading drops anything typed and not saved yet.
 * Mounted once, in App.
 */
export default function NewVersionPrompt() {
  const { show, later } = useNewVersion()

  return (
    <ConfirmModal
      open={show}
      title="A new version of Pixel Alpha is ready"
      message="Reload to see the latest figures and fixes. Anything you have typed on this page and not saved yet will be lost."
      confirmLabel="Reload now"
      cancelLabel="Later"
      // It opens on a timer, possibly mid-typing: with the focus on "Reload
      // now", the next Space or Enter reloaded the page and lost the form.
      focusCancel
      onConfirm={() => window.location.reload()}
      onCancel={later}
    />
  )
}
