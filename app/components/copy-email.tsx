'use client';

import { useState } from 'react';
import { Toast } from './toast';
import { MeSpot } from './little-me/spot';

const CopyEmail = ({ text = 'email', className = '' }) => {
	const [showToast, setShowToast] = useState(false);

	const handleEmailClick = (e: React.MouseEvent) => {
		e.preventDefault();
		navigator.clipboard.writeText('younes@abouelomoum.com');
		setShowToast(true);
		setTimeout(() => setShowToast(false), 2000);
	};

	return (
		<span className={className}>
			<a
				onClick={handleEmailClick}
				data-me="mail"
				data-me-on="click"
				className="hover:underline cursor-pointer">
				{text}
				<MeSpot />
			</a>

			<Toast message="email copied to clipboard!" isVisible={showToast} />
		</span>
	);
};

export default CopyEmail;
