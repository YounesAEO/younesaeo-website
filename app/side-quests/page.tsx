import CopyEmail from '../components/copy-email';
import OldLink from '../components/old-link';
import { MeSpot } from '../components/little-me/spot';

export default function SideQuests() {
	// `act` names something the little man performs when the quest is hovered
	// (see app/components/little-me/acts.ts).
	const quests: {
		text: string;
		done?: boolean;
		act?: string;
		link?: { text: string; href: string };
	}[] = [
		{
			text: 'learn to ride a motorbike',
			act: 'motorbike',
			done: true,
		},
		{
			text: "play the twelve variations of mozart's ",
			act: 'piano',
			link: {
				text: 'twinkle twinkle little star',
				href: 'https://www.youtube.com/watch?v=hCKBl-TpRzc&ab_channel=Rousseau',
			},
		},
		{ text: 'fly a plane', act: 'plane' },
		{ text: 'learn swimming (the right way)', act: 'swim' },
		{
			text: 'skydive in ',
			act: 'skydive',
			link: {
				text: 'dubai',
				href: 'https://www.youtube.com/watch?v=bFIB05LGtMs',
			},
		},
		{
			text: 'bungee jump in ',
			act: 'bungee',
			link: {
				text: 'switzerland',
				href: "https://www.google.com/maps/place/Pont+suspendu+de+Niouc+-+Pont+de+l'araign%C3%A9e/@46.2642059,7.5564541,17z/data=!3m1!4b1!4m6!3m5!1s0x478f21fcf605c1df:0xd5bbea1fb1c58a73!8m2!3d46.2642059!4d7.5564541!16s%2Fg%2F112yf76x6?entry=ttu&g_ep=EgoyMDI0MTIxMS4wIKXMDSoASAFQAw%3D%3D",
			},
		},
		{ text: 'host a ppt night', act: 'ppt' },
		{ text: 'throw karaoke party for spacetoon songs only', act: 'karaoke' },
		{ text: 'do a proper backflip', act: 'backflip' },
		{ text: 'stand on both hands', act: 'handstand' },
		{ text: 'juggle with 3 balls', act: 'juggle' },
		{ text: 'play a poker tournament', act: 'poker' },
		{ text: 'shoot a real gun', done: true, act: 'gun' },
		{ text: 'finish a marathon under 3h30', act: 'marathon' },
		{ text: 'learn to dance salsa', act: 'salsa' },
		{ text: 'finish an ironman under 12h', act: 'ironman' },
		{
			text: 'shoot an RPG in ',
			act: 'rpg',
			link: {
				text: 'cambodia',
				href: 'https://www.getyourguide.com/phnom-penh-l273/cambodia-shooting-range-phnom-penh-sightseeing-tour-t686055/?ranking_uuid=398cca4a-276e-4d9e-8637-4bc52a7d65fc',
			},
		},
		{ text: 'ride a bicycle from france to morocco', act: 'bicycle' },
		{ text: 'have a coffee with 100 strangers (46/100)', act: 'coffee' },
		{
			text: 'ski from ',
			act: 'ski',
			link: {
				text: "l'aiguille rouge",
				href: 'https://g.co/kgs/hxXUWUr',
			},
		},
		{
			text: 'watch all ',
			act: 'movie',
			link: {
				text: 'best picture award winners',
				href: 'https://www.imdb.com/list/ls009480135/',
			},
		},
		{ text: 'skinny dip', act: 'skinny' },
		{
			text: 'scuba dive in the ',
			act: 'scuba',
			link: {
				text: 'great barrier reef',
				href: 'https://maps.app.goo.gl/tHFPYnaUgLXjouZ9A',
			},
		},
		{ text: 'read 100 books in 10 years (3/100)', act: 'read' },
		{ text: 'travel with a stranger', act: 'travel' },
		{ text: 'do an improv class', act: 'improv' },
		{
			text: 'reach 2000 elo in ',
			act: 'chess',
			link: {
				text: 'lichess',
				href: 'https://lichess.org/@/PunisherKira/perf/rapid',
			},
		},
		{
			text: 'reach immortal rank in ',
			act: 'valorant',
			link: { text: 'valorant', href: 'https://playvalorant.com/' },
		},
		{
			text: 'live 6 months in a spanish speaking country and learn spanish',
			act: 'spanish',
		},
		{
			text: 'reach top 1000 in Monkeytype',
			act: 'type',
		},
		{
			text: 'build ',
			act: 'code',
			link: {
				text: 'challenging projects every programmer should try',
				href: 'https://austinhenley.com/blog/challengingprojects.html',
			},
		},
		{
			text: 'build my dream computer',
			act: 'pc',
		},
		{
			text: "solve a rubik's cube in under 30 seconds (PR: 1m 54s)",
			act: 'cube',
		},
		{
			text: "spend new year's eve in times square",
			act: 'nye',
		},
	];

	return (
		<section className="mb-16">
			<h1 className="text-4xl font-bold mb-8">
				Here is the list of things I wanna do before I die.
			</h1>
			<div className="bg-gradient-to-r from-orange-100 to-transparent p-4 mb-8 rounded">
				<p className="text-lg">
					Life is a video game and what are video games without side
					quests ? These are usually things that I saw someone else do
					and thought{' '}
					<span className="font-bold">
						"HELL YEAH, THIS IS SICK !"
					</span>
				</p>

				<p className="text-sm mt-6">
					* I wanna get to a 100 quests, so if you've got ideas,{' '}
					<CopyEmail text="drop me a message !" className="inline" />
				</p>
			</div>
			<ul className="space-y-12 text-lg">
				{quests.map((quest, index) => (
					<li
						key={index}
						data-me={quest.act ?? (quest.done ? 'cheer' : '')}
						className={quest.done ? 'line-through' : ''}>
						* {quest.text}
						{quest.link && (
							<OldLink
								text={quest.link.text}
								href={quest.link.href}
							/>
						)}
						<MeSpot />
					</li>
				))}
			</ul>
		</section>
	);
}
