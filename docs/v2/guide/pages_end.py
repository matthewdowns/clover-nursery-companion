"""After the build: the phone, the Boot button, the last checks, what to do if something is wrong, and the checklist."""
import facts as f
from kit import Page, check, info, md, rows, shots, start, step, ticks, typed, unproven, warn
import scenes as S
import versions as V
import re

# ------------------------------------------------------------------ 15
Page(start(15, 'From the first plug-in to the first logged feed. You need one phone, the setup card from stage 1, and your Wi-Fi password.')
     + step('15.1', 'Find a safe place for the open board.', need='bare')
     + ticks('<b>At least 1 m (3 ft) from the crib,</b> with the whole cable. A cord can strangle a child, so cover it all the way down.', '<b>Out of every child’s reach.</b> Small parts can break off and be swallowed.',
             '<b>Dry, and on wood or plastic.</b> Metal under the board shorts it. Never lay anything on it, and let air reach it.', '<b>Fixed,</b> so that nobody pulls it down by the cable. Tape the cable to the shelf.',
             '<b>No coin cell, and no flowers.</b> Both need the housing. With flowers, use the board only at your table while you sit beside it.')
     + unproven('How long an open board lasts in a room with a child. A housing is safer.')
     + '<h2>If Clover setup doesn’t appear in the next step</h2>'
     + '<p>Wait a full minute, and look again. If you did step 11.1, Clover may still know your home Wi-Fi. Connect the computer, and type these lines. Then plug in the charger again.</p>' + typed('python3 tools/v2.py monitor', 'wifi forget')
     + '<p><b>Without a computer:</b> hold the button for 10 seconds. With the housing it’s the Boot key, and on the open board the small button marked <b>B</b> on the XIAO.</p>', stage=15, kind='tight')
Page(step('15.2', 'Plug Clover in, if it isn’t already. Wait about half a minute.', more='Clover has no home Wi-Fi yet, so it starts its own. It’s called <b>Clover setup.</b> The flowers stay dark.')
     + step('15.3', 'Scan <b>code 1</b> on the setup card with your phone’s camera, and join Clover’s Wi-Fi. The setup page opens by itself. If it doesn’t, scan <b>code 2.</b>')
     + shots(('wifi-1', '<b>15.4</b> Tap <b>Choose a network.</b>'), ('wifi-2', '<b>15.5</b> Tap your home network.'), ('wifi-3', '<b>15.6</b> Type its password, and tap <b>Join.</b>'))
     + info('<b>The phone warns that this Wi-Fi has no internet?</b> That’s right. Stay connected to it until 15.7.'), stage=15, kind='tight')
Page(shots(('wifi-4', '<b>15.7</b> Clover is on your Wi-Fi. Write down the 8 digits. They work once, for 10 minutes.'), ('app-0', '<b>15.8</b> Put the phone back on your <b>home Wi-Fi.</b> Open <b>http://clover.local</b> in its browser, and enter the digits.'), ('app-1', '<b>15.9</b> Type your name. The others will see it beside what you log.'))
     + check('The page <b>What’s your name?</b> is on your phone.', wrong='make sure that the phone is on your home Wi-Fi, not on Clover’s and not on mobile data. If 10 minutes are over, tap <b>I don’t have the code</b> and follow the page.')
     + info('The pictures are from the real app, connected to a simulated Clover. The network, the names and the digits are examples. The app is still changing, so a page may look a little different.'), stage=15)
Page(shots(('app-2', '<b>15.10</b> Choose your flower. With flowers, Clover shows its color for 10 seconds. After 1.6, the line about lights is missing. Tap <b>Continue.</b>'), ('app-3', '<b>15.11</b> Swipe to the look that you want, and tap its button, such as <b>Use Bloom.</b> You can change it later.'), ('app-4', '<b>15.12</b> Type your baby’s name, or leave it empty. Tap whether your baby is born yet.'))
     + shots(('app-5', '<b>15.13</b> Add the others who look after your baby, or tap <b>Skip.</b>'), ('app-6', '<b>15.14</b> Choose how your baby is fed. This sets the buttons.'), ('app-7', '<b>15.15</b> Three more pages ask small things. Then read this one, and tap <b>Get started.</b>')), stage=15, kind='tight smaller')
Page('<h2>Log the first feed</h2><p>Your baby isn’t born yet? Then Clover is ready. Do this after the birth.</p>' + shots(('today-2', '<b>15.16</b> Tap <b>Breastfeed,</b> and then <b>Left</b> or <b>Right.</b> For a bottle, tap <b>Log bottle.</b>'), ('today-3', '<b>15.17</b> The feed runs. The flower on that side glows. Tap <b>End feed</b> when it’s over.'), ('today-4', '<b>15.18</b> It’s saved. Ended too early? Tap <b>Resume feed.</b>'))
     + check('The feed is on the page Today.', 'With flowers: the one on that side was lit during the feed.', title='Done', wrong='look whether the page says that it isn’t connected. Then see “The app doesn’t open” on page <!--phone-->.')
     + info('<b>Keep the page as an app.</b> iPhone: tap Share, then <b>Add to Home Screen.</b> Android: open the browser’s menu, then <b>Add to Home screen.</b>',
            '<b>Another phone:</b> add the person in the app under Settings, <b>People and phones.</b>'), stage=15)

# ------------------------------------------------------------------ living with it
press = f.table(f.SOURCE, '## The Boot button')
shows = f.rows_after('| Flowers | Meaning')
Page(f'''<h1>The Boot key and rescue</h1>
<div class="row"><div style="width:62mm">{S.boot_pic()}</div><div class="grow"><p>Loosen the screw below and slide the planter down. Press the key above the raised word <b>BOOT.</b> It touches nothing live. <b>No housing?</b> Press the small button marked <b>B</b> on the XIAO. It’s the same button.</p>
{rows(('Press', 'What happens'), [tuple(md(c) for c in r) for r in press])}</div></div>
<h2>What the flowers say</h2>
<div class="row two"><div class="grow">{rows(('Flowers', 'Meaning'), [tuple(md(c) for c in r) for r in shows[:3]])}</div><div class="grow">{rows(('Flowers', 'Meaning'), [tuple(md(c) for c in r) for r in shows[3:]])}</div></div>
<h2>Rescue</h2>
<p>If Clover can’t start, or an upload fails: connect the computer with the data cable. On the wall, cut the cable tie first. <b>Hold the Boot key or button B while you plug it in,</b> then let go, and type:</p>
{typed('python3 tools/v2.py upload')}
<p>Your records stay, unless you type <code>--erase:</code> that’s only for the very first upload, in 1.7. Unplug it and plug it in again to leave this mode. Afterwards put in a new cable tie. It goes in and comes out at the front, as in 14.2, so the base stays on the wall. Then the planter with its screw.</p>''', title='After the build', kind='tight')

names = {f.plain(r[0]): r for r in f.CHECKS}
later = [names[k] for k in ('Temperature', 'CO₂', 'Light sensor')]
Page(f'''<h1>Checks for the first days</h1>
{rows(('', 'What', 'How', 'Pass'), [('<span class="tick"></span>', *(md(c) for c in r)) for r in later])}
{info('<b>To type a command now,</b> the computer needs its own cable in the XIAO, as under Rescue. That takes a new cable tie. The app shows most readings too.', '<b>CO₂:</b> on the wall, open the window wide and wait until the number stops falling.')}
{warn('With flowers: until every bench check has passed', 'Unplug Clover when nobody is at home or awake. They are the fuse, the charger and the dark start in stage 11, and the one-hour test in stage 13.')}
<h3>Every few months</h3>
{ticks('The planter’s screw is tight.', 'The cable is covered all the way, and out of reach. Your baby reaches further each month.', 'The charger and the outside of Clover are no more than warm.')}
{unproven('How well the sensors read inside the housing, how long the key’s spring lasts, and how strong the Wi-Fi is on a real wall.')}''', title='After the build', kind='tight')



def growing():
    """The steps from one Clover to a bigger one, worked out from the steps. It's called when every page is there."""
    def new(old, more, only=lambda n: True):
        a, b = set(old), set(old) | set(more)
        return [s.number for s in V.STEPS if V.does(b, s) and not V.does(a, s) and only(V.stage_of(s.number))]
    room, lamps, full = V.VERSIONS['+ room light'], V.VERSIONS['Flowers, at the table only'], V.VERSIONS['The base build']
    some = [s.number for s in V.STEPS if s.number and (set(s.wires) & V.LAMP_WIRES or set(s.links) & V.LAMP_LINKS) and s.number not in new(room, ('flowers',))]
    in_board = lambda n: 3 <= n <= 11
    inside = lambda one, base: ', '.join(new(set(V.VERSIONS['Housing without flowers']) - {'light'} | set(base), (one,), lambda n: n >= 12))
    whole = f'Stages {V.runs(sorted({V.stage_of(n) for n in new((), ("board",))}))}, without the steps that your route skips'
    return rows(('You add', 'Do these steps', 'Then check'), [
        ('<b>Air,</b> to the board alone', whole, 'All checks in them. The XIAO is only soldered in stage 8, so nothing changes.'),
        ('<b>The light sensor</b>', f'{", ".join(new(("board",), ("light",)))}. In a housing also {inside("light", ())}.', 'The test under the step, then 9.5'),
        ('<b>Air quality</b>', f'{", ".join(new(room, ("quality",)))}. In a housing also {inside("quality", ("light",))}.', 'The test under the step, then 9.5'),
        ('<b>The clock,</b> only with the housing', f'{", ".join(new((*room, "housing"), ("clock",)))}', 'The test under the step, then 9.5'),
        ('<b>The flowers</b>', f'Delete <code>device.local.json</code>. Do {", ".join(n for n in new(room, ("flowers",), lambda n: 3 <= n <= 6))}. In {", ".join(some)}, solder the lines that say flowers. Then 8.4 and stages 10 and 11, with an upload as in 11.6. In a housing also {inside("flowers", ("light",))}.',
         f'In 7.1 and 7.2 the lines that say flowers, before you plug it in. In 7.3 only the fuse and the 330 Ω resistor: the XIAO is in place now and changes the others. Measure the 10 kΩ resistor before you solder it.'),
        ('<b>The housing</b>', f'Stages {V.runs(sorted({V.stage_of(n) for n in new(room, ("housing",))} - {11}))}, and 11.1 for the Wi-Fi. The corner holes have to take a screw, as in 3.3. If one is tight, leave its screw out: don’t drill a finished board.', 'All checks in them. With flowers, stage 13 has the one-hour test.'),
    ], 'small')


Page(f'''<h1>Add something later</h1>
<p>Clover keeps its records. <b>Unplug it first.</b> If it’s in a housing, open it, and undo stage 12 from its end as far as you need. For work on the board, take the base off the wall first: 14.5 to 14.3, backwards.</p>
<!--growing-->
{info('<b>After an upload</b> Clover finds the new parts by itself. For sensors you don’t have to upload anything.', '<b>Without --erase.</b> It would erase your records.')}''', title='After the build', kind='tight')

# ------------------------------------------------------------------ trouble
TROUBLE = f.table(f.SOURCE, '## If something is wrong')
HOUSE = f.rows_in(f.HOUSING, '| You notice | Look for')
nice = lambda t: md(t.replace('The other type of lights on the install page, or `byteOrder`','`byteOrder` in `device.local.json`, as in the box after step 10.4').replace('Press Boot once','Press the Boot key or button B once')).replace('the rescue route above', 'the rescue route on page <!--rescue-->')
split = [r for r in TROUBLE if len(r[1]) < 700]
Page('<h1>If something is wrong</h1><p><b>Unplug first, every time.</b> Then find what you see on the left. Names such as <b>A14</b> are holes on the main board. Words in <code>this type</code> are commands for the monitor, step 1.9.</p>'
     + rows(('What you see', 'Where to look'), [tuple(nice(c) for c in r) for r in split[:9]], 'help')
     + '<p>The window says <code>command not found</code> or <code>can’t open file</code>? See step 1.5. Your very first upload fails? Type it again with <code>--erase</code>, as in 1.7. Does a later one fail? See Rescue on page <!--rescue-->.</p>', title='If something is wrong')
Page(rows(('What you see', 'Where to look'), [tuple(nice(c) for c in r) for r in split[9:]], 'help')
     + info('<b>All four sensors work alone, but drop out together?</b> Pull the light sensor’s plug. If the other three are steady now, leave the clock off. The file <code>docs/v2/wiring.md</code> says how to keep the clock: it takes two tiny resistors off its board.')
     + '<h2>Phone and app</h2>' + rows(('What you see', 'What to do'), [
         ('The app doesn’t open', 'Is the phone on your home Wi-Fi? Open <b>http://clover.local</b>. If the browser doesn’t find it, look up Clover’s address in your router, and open that.'),
         ('No setup Wi-Fi in 15.3', 'Hold the Boot key, or button B on an open board, for 10 seconds. One flower turns blue after 5: keep holding. Without lights, count.'),
         ('Clover doesn’t join your Wi-Fi', 'Type the password again: big and small letters count. Then try with Clover close to the router.'),
         ('You have a new router', 'Hold the Boot key, or button B, for 10 seconds, and start again at 15.3. Your records stay.')], 'help'), title='Troubleshooting')
Page('<h2>The housing</h2>' + rows(('What you see', 'Where to look'), [tuple(nice(c) for c in r) for r in HOUSE], 'help')
     + warn('Stop using it', 'if it smells, if plastic softens or changes shape, if the outside gets warmer than 45 °C, or if the charger buzzes or gets hot. Pull out the charger, and don’t plug Clover in again.')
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

part = lambda head, *lines: f'<div class="part"><h3>{head}</h3>{ticks(*lines)}</div>'
Page('<h1>Checklist</h1><div class="final">'
     + part('Before the iron', 'All parts are here', 'Fit test fits, housing is printed', 'XIAO answers <code>status</code>', 'Setup card is printed', 'Board is marked A, T, 1, 14 on the back')
     + part('On the board', '14 header pins', *(V.both(words, count) for words, count in (
         ('Resistors, capacitors, chip and fuse: {}', lambda v: sum(n for no, n in V.parts_of(v).items() if no in V.NUMBER.values())), ('Links: {}', lambda v: len(V.links_of(v))), ('Wires: {}', lambda v: len(V.wires_of(v))))),
            f'With flowers: chip’s notch is left, stripe is over {f.where("100 uF", "striped side, -")}', 'All legs are 2 mm or shorter')
     + part('Meter, before power', 'No pair beeps that must not', 'All pairs beep that should', 'All your ohm readings match')
     + part('Power', 'XIAO sits jack down', V.both('Voltages that match: {}', lambda v: sum(1 for r in f.rows_after('| Red probe on') if 'flowers' in v or not V.for_lamps(*re.findall(f.HOLES, r[0])))), 'Each sensor’s address is listed', 'With flowers: left, then right, right colors')
     + part('Bench test, with flowers', 'Fuse passes', 'Charger runs 10 minutes without a restart', '20 dark starts', 'One hour: 45 °C or less', 'Normal program is back on')
     + part('Housing', f'{f.BASE_SCREWS} small screws. With both extras {f.ALL_SCREWS}, and without flowers {V.screws_of(V.VERSIONS["Housing without flowers"])}', f'{V.parts_of(V.VERSIONS["The base build"])[f.P_WASHER]} washers under sensor screws, or {V.parts_of(V.ALL)[f.P_WASHER]} with the air quality sensor', 'No wire is near the fuse', 'Foam is in place', 'Boot key clicks')
     + part('On the wall', '1 m (3 ft) from the crib', 'Whole cable is covered', 'Cable tie is closed', 'Arch clicked, planter’s screw is tight')
     + part('On the phone', 'Clover is on your Wi-Fi', 'Clover is on the home screen', 'First feed is logged')
     + '</div>', title='Checklist')
