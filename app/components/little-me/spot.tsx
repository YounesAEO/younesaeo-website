// Marks where the little man stands: on the text baseline, just after
// whatever comes before this. A zero-size inline-block sits exactly there.
export function MeSpot({ home = false }: { home?: boolean }) {
	return (
		<span
			data-me-spot=""
			data-me-home={home ? '' : undefined}
			aria-hidden="true"
			className="inline-block h-0 w-0"
		/>
	);
}
