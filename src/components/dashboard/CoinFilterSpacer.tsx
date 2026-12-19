/**
 * Room at the end of a page for the floating "Coins" button. Under 900px the
 * coin filter is a round button fixed to the bottom-right corner; without
 * this, it sat on top of the page's last card (the last coin's total, the
 * table's pager). Put it last in any page that mounts `CoinFilterCloud`.
 */
export default function CoinFilterSpacer() {
  return <div className="hidden h-[84px] max-[900px]:block" aria-hidden="true" />
}
