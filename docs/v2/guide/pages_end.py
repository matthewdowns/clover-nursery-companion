"""After the build: the phone, the Boot button, the last checks, what to do if something is wrong, and the checklist."""
import facts as f
from kit import Page, check, info, md, rows, shots, start, step, ticks, typed, unproven, warn
import scenes as S

# ------------------------------------------------------------------ 15
Page(start(15, 'From the first plug-in to the first logged feed. You need one phone, the setup card from stage 1, and your Wi-Fi password.')
     + step('15.1', 'Plug Clover in, if it isn’t already. Wait about half a minute.', more='Clover has no home Wi-Fi yet, so it starts its own. It’s called <b>Clover setup.</b> The flowers stay dark.')
     + step('15.2', 'Scan <b>code 1</b> on the setup card with your phone’s camera, and join Clover’s Wi-Fi. The setup page opens by itself. If it doesn’t, scan <b>code 2.</b>')
     + shots(('wifi-1', '<b>15.3</b> Tap <b>Choose a network.</b>'), ('wifi-2', '<b>15.4</b> Tap your home network.'), ('wifi-3', '<b>15.5</b> Type its password, and tap <b>Join.</b>'))
     + info('<b>The phone warns that this Wi-Fi has no internet?</b> That’s right. Stay connected to it until 15.6.'), stage=15, kind='tight')
Page(shots(('wifi-4', '<b>15.6</b> Clover is on your Wi-Fi. Write down the 8 digits. They work once, for 10 minutes.'), ('app-0', '<b>15.7</b> Put the phone back on your <b>home Wi-Fi.</b> Open <b>http://clover.local</b> in its browser, and enter the digits.'), ('app-1', '<b>15.8</b> Type your name. The others will see it beside what you log.'))
     + check('The page <b>What’s your name?</b> is on your phone.', wrong='make sure that the phone is on your home Wi-Fi, not on Clover’s and not on mobile data. If 10 minutes are over, tap <b>I don’t have the code</b> and follow the page.')
     + info('The pictures are from the real app, connected to a simulated Clover. The network, the names and the digits are examples. The app is still changing, so a page may look a little different.'), stage=15)
Page(shots(('app-2', '<b>15.9</b> Choose your flower. Clover shows its color for 10 seconds.'), ('app-3', '<b>15.10</b> Choose a look for this phone. You can change it later.'), ('app-4', '<b>15.11</b> Type your baby’s name, or leave it empty. Tap whether your baby is born yet.'))
     + shots(('app-5', '<b>15.12</b> Add the others who look after your baby, or tap <b>Skip.</b>'), ('app-6', '<b>15.13</b> Choose how your baby is fed. This sets the buttons.'), ('app-7', '<b>15.14</b> Answer the rest. Read this page, and tap <b>Get started.</b>')), stage=15, kind='tight smaller')
Page('<h2>Log the first feed</h2>' + shots(('today-2', '<b>15.15</b> Tap <b>Breastfeed,</b> and then <b>Left</b> or <b>Right.</b> For a bottle, tap <b>Log bottle.</b>'), ('today-3', '<b>15.16</b> The feed runs. The flower on that side glows. Tap <b>End feed</b> when it’s over.'), ('today-4', '<b>15.17</b> It’s saved. <b>Resume feed</b> takes a mistake back.'))
     + check('The feed is on the page Today.', 'With flowers: the one on that side was lit during the feed.', title='Done', wrong='see “The app doesn’t open” on page <!--help-->.')
     + info('<b>Keep the page as an app.</b> iPhone: tap Share, then <b>Add to Home Screen.</b> Android: open the browser’s menu, then <b>Add to Home screen.</b>',
            '<b>Another phone:</b> add the person in the app under Settings, <b>People and phones.</b>'), stage=15)

# ------------------------------------------------------------------ living with it
press = f.table(f.SOURCE, '## The Boot button')
shows = f.rows_after('| Flowers | Meaning')
Page(f'''<h1>The Boot key</h1>
<div class="row"><div style="width:62mm">{S.boot_pic()}</div><div class="grow"><p>Loosen the screw below and slide the planter down. Press the key above the raised word <b>BOOT.</b> It touches nothing live.</p>
{rows(('Press', 'What happens'), [tuple(md(c) for c in r) for r in press])}</div></div>
<h2>What the flowers say</h2>
{rows(('Flowers', 'Meaning'), [tuple(md(c) for c in r) for r in shows])}
<h2>Rescue</h2>
<p>If an update leaves Clover unable to start: cut the cable tie, and connect the computer with the data cable. <b>Hold the Boot key while you plug it in,</b> then let go, and type:</p>
{typed('python3 tools/v2.py upload')}
<p>Your records stay. Unplug it and plug it in again to leave this mode. Afterwards put in a new cable tie, and the planter with its screw.</p>''', title='After the build', kind='tight')

names = {f.plain(r[0]): r for r in f.CHECKS}
later = [names[k] for k in ('Wi-Fi', 'Temperature', 'CO₂', 'Light sensor')]
Page(f'''<h1>Checks for the first days</h1>
<p>Clover has to show that it can be trusted. These four need time, or the place where it hangs.</p>
{rows(('', 'What', 'How', 'Pass'), [('<span class="tick"></span>', *(md(c) for c in r)) for r in later])}
{info('<b>To type a command now,</b> the computer needs its own cable in the XIAO, as under Rescue. The app shows most readings too.', '<b>CO₂:</b> on the wall, open the window wide and wait until the number stops falling.')}
{warn('Until every check has passed', 'Unplug Clover when nobody is at home or awake. That includes the fuse, the charger and the one-hour test in stages 11 and 13.')}
<h2>Every few months</h2>
{ticks('The planter’s screw is tight.', 'The cable is covered all the way, and out of reach. Your baby reaches further each month.', 'The charger and the outside of Clover are no more than warm.', 'The app says that a backup was made. <b>Settings</b> shows it.')}
{unproven('How well the sensors read inside the housing, how long the key’s spring lasts, and how strong the Wi-Fi is on a real wall.')}''', title='After the build', kind='tight')

# ------------------------------------------------------------------ trouble
TROUBLE = f.table(f.SOURCE, '## If something is wrong')
HOUSE = f.rows_in(f.HOUSING, '| You notice | Look for')
nice = lambda t: md(t).replace('the rescue route above', 'the rescue route on page <!--rescue-->').replace('colours', 'colors')
split = [r for r in TROUBLE if len(r[1]) < 700]
Page('<h1>If something is wrong</h1><p><b>Unplug first, every time.</b> Then find what you see on the left. Names such as <b>A14</b> are holes on the main board. Words in <code>this type</code> are commands for the monitor, step 1.7.</p>'
     + rows(('What you see', 'Where to look'), [tuple(nice(c) for c in r) for r in split[:9]], 'help'), title='If something is wrong')
Page(rows(('What you see', 'Where to look'), [tuple(nice(c) for c in r) for r in split[9:]], 'help')
     + info('<b>All four sensors work alone, but drop out together?</b> Pull the light sensor’s plug. If the other three are steady now, leave the clock off. The file <code>docs/v2/wiring.md</code> says how to keep the clock: it takes two tiny resistors off its board.')
     + '<h2>Phone and app</h2>' + rows(('What you see', 'What to do'), [
         ('The app doesn’t open', 'Is the phone on your home Wi-Fi? Open <b>http://clover.local</b>. If the browser doesn’t find it, look up Clover’s address in your router, and open that.'),
         ('No setup Wi-Fi in 15.2', 'Hold the Boot key for 10 seconds. One flower turns blue after 5: keep holding. Without lights, count.'),
         ('Clover doesn’t join your Wi-Fi', 'Type the password again: big and small letters count. Then try with Clover close to the router.'),
         ('You have a new router', 'Hold the Boot key for 10 seconds, and start again at 15.2. Your records stay.')], 'help'), title='Troubleshooting')
Page('<h2>The housing</h2>' + rows(('What you see', 'Where to look'), [tuple(nice(c) for c in r) for r in HOUSE], 'help')
     + warn('Stop using it', 'if it smells, if plastic softens or changes shape, if the outside reaches 50 °C, or if the charger buzzes or gets hot. Pull out the charger, and don’t plug Clover in again.')
     + info('<b>Still stuck?</b> Write down the step, what you saw, and the readings. Take a photo of both sides of the board. Then open an issue: <a href="https://github.com/matthewdowns/clover-nursery-companion/issues">github.com/matthewdowns/clover-nursery-companion/issues</a>'), title='Troubleshooting')

# ------------------------------------------------------------------ the end
Page(f'''<h1>Where this guide comes from</h1>
<p>A program makes this guide from the project’s own files. The parts, prices and links come from <code>docs/v2/wiring.md</code>, and every hole and wire from <code>tools/v2_wiring.py</code>, which also checks them against the program in the XIAO. The drawings come from the models in <code>hardware/v2</code>.</p>
<p>So the pictures and the tables agree with each other. That doesn’t prove that the design works. Only a build does.</p>
<h2>What was checked, and how</h2>
{rows(('What', 'How', 'Not checked'), [
    ('Wiring', 'A program follows each circuit through holes, links and wires, and compares it with the data sheets', 'A real board'),
    ('Housing', 'Room for each part, screw, wire and tool, in a computer model', 'A real print'),
    ('Clover’s program', 'Tests on a computer, with a simulated Clover', 'A real XIAO'),
    ('The app', 'Tests in three browsers', 'A real Clover'),
    ('Air and heat', 'Calculated in part', 'Any measurement'),
    ('This guide', 'Read through step by step, against the models and tables', 'A person building with it')])}
<h2>More to read, in the project</h2>
<ul><li><code>docs/v2/wiring.md</code>: the circuit, the pins, the bench checks, and the sources</li><li><code>hardware/v2/README.md</code>: the housing, your own name and flowers on it, other colors</li><li><code>docs/v2/connect.md</code>: Siri, NFC stickers and Home Assistant</li></ul>
<p class="small">The typefaces are Nunito and JetBrains Mono, under the SIL Open Font License. Product names belong to their owners. Crib and cord safety: CPSC, <a href="https://www.cpsc.gov/s3fs-public/5066.pdf">cpsc.gov/s3fs-public/5066.pdf</a></p>''', title='About this guide')

part = lambda head, *lines: f'<h3>{head}</h3>{ticks(*lines)}'
Page('<h1>Checklist</h1><div class="final">'
     + part('Before the iron', 'All parts are here', 'Fit test fits, housing is printed', 'XIAO answers <code>status</code>', 'Setup card is printed', 'Board is marked A, T, 1, 14 on the back')
     + part('On the board', '14 header pins', '4 resistors, 1 chip, 3 capacitors, 1 fuse', 'Chip’s notch is left, stripe is over O9', '12 links, a to l', '16 wires, 1 to 16', 'All legs are 2 mm or shorter')
     + part('Meter, before power', 'No pair beeps that must not', 'All pairs beep that should', '5 ohm readings match')
     + part('Power', 'XIAO sits jack down', f'{len(f.rows_after("| Red probe on"))} voltages match', 'Each sensor’s address is listed', 'Lights: left, then right, right colors')
     + part('Bench test', 'Fuse passes', 'Supply passes, with an oscilloscope', '20 dark starts', 'One hour: 45 °C or less', 'Normal program is back on')
     + part('Housing', f'{f.BASE_SCREWS} small screws, or {f.ALL_SCREWS} with both extras', '3 washers under sensor screws', 'No wire touches the fuse', 'Foam is in place', 'Boot key clicks')
     + part('On the wall', '1 m (3 ft) from the crib', 'Whole cable is covered', 'Cable tie is closed', 'Arch clicked, planter’s screw is tight')
     + part('On the phone', 'Clover is on your Wi-Fi', 'Clover is on the home screen', 'First feed is logged')
     + '</div>', title='Checklist')
