"""The pages before the build: what it is, what you need, and the skills."""
import base64

import boards as B
import facts as f
from kit import LAMPS, Page, box, check, info, md, no, rows, tag, tick, ticks, unproven, warn
import scenes as S
import sketches as K
import things
import versions as V

ROOT = f.ROOT
at = f.where


def photo(path, width, kind='jpeg'):
    return f'<img src="data:image/{kind};base64,{base64.b64encode((ROOT / path).read_bytes()).decode()}" style="width:{width}mm" alt="">'


# ------------------------------------------------------------------ cover
Page(f'''{photo('hardware/v2/images/nursery-wall.jpg', 210)}
<div class="title"><h1>Clover v2</h1><p class="big">Building guide</p>
<p>From a bag of parts to the first logged feed, step by step</p></div>
<p class="foot">Computer render. Nobody has built one yet. See page 2.</p>''', kind='cover')

# ------------------------------------------------------------------ read this first
Page(f'''<h1>Read this first</h1>
<div class="open"><h3>Nobody has built this yet</h3>
<p>The design was checked on paper, against data sheets and photos, and with computer models. Nothing has been printed, soldered, powered or measured. The pictures in this guide are drawn from the models.</p>
<p>So a step here may be wrong, or harder than it looks. A box with a <b>dashed edge, like this one,</b> marks what only a real build can show. Please report what you find: <a href="https://github.com/matthewdowns/clover-nursery-companion/issues">github.com/matthewdowns/clover-nursery-companion/issues</a></p></div>
{warn('Clover is not a medical device, a baby monitor or an alarm', 'It keeps a log, shows the air in the room, and glows. It doesn’t watch your baby. It doesn’t detect smoke, gas or carbon monoxide. Keep your normal alarms.')}
{warn('Don’t leave it running alone in a nursery until every bench check has passed', 'They are in stages 11 and 13. You can do all of them with the tools on page <!--tools-->. A Clover without flowers has no bench checks: it needs the checks of the stages on its route.')}
{info('<b>Never soldered before?</b> Read the skills pages first, and practice on a spare board. <b>If a check fails</b> and you can’t find out why, stop there. Don’t plug it in to see what happens.')}''', title='Before you start', kind='large')

Page(f'''<h1>Where Clover goes</h1>
<p>Choose its place on the wall before you buy a cable or a cord cover.</p>
<div class="middle">{K.cot_room().svg()}</div>
<div class="row three">{''.join(f'<div class="grow">{d.svg()}<p class="small">{words}</p></div>' for d, words in K.bad_places())}</div>
{info('<b>Good places:</b> an inside wall with a socket below, out of a child’s reach. Clover needs your home Wi-Fi there.', '<b>Dry and at room temperature.</b> The cable goes straight down from Clover.', '<b>Measure from that place down to the socket.</b> The cable of the listed charger is 1.5 m long, so Clover hangs at most about 1.4 m (4½ ft) above the socket. Buy a cord cover that is as long as the whole way.')}''', title='Before you start', kind='large')

# ------------------------------------------------------------------ how to read it
legend = [
    (S.board(['headers', '100k'], ['100 uF'], width=56).svg(), '<b>Orange with a thick edge</b> is new in this step. <b>Gray</b> was there before. The arrow shows which way it goes.'),
    (box((f.C100N, 1)), 'The box in the corner says which <b>parts</b> the step takes, and how many. The number in the black circle is the part’s number in the list on the next pages.'),
    ('<span class="hole" style="font-size:22pt">E1</span>', 'A letter with a number is a <b>hole on the perfboard</b>: column E, row 1.'),
    (f'<div class="wires"><span class="id">5</span> <span class="id link">b</span></div>', 'A number in a square is an insulated <b>wire</b>, 1 to 16. A letter in a circle is a <b>link</b>, a short piece of bare wire. Part numbers start at 21, so they can’t be mixed up.'),
    (tick(), 'An empty box is for your <b>tick</b>. Tick each wire when it’s soldered. Then you can stop at any time and go on tomorrow.'),
    (K.bad(K.sheet(9, 9), 4.5, 4.5, 4).svg(), 'A cross marks a picture of what is <b>wrong</b>.'),
]
Page(f'''<h1>How to read this guide</h1>
<table class="legend">{''.join(f'<tr><td class="middle">{a}</td><td>{b}</td></tr>' for a, b in legend)}</table>
<h2>The stages</h2>
<!--stages-->
<p>Each ends with a box, <b>Check before you go on.</b> A fault is easy to find right after the step that made it, and hard to find later.</p>''', title='Before you start')

# ------------------------------------------------------------------ which one to build
s = f.STAGES
skip = f.wiring.tables(f.USED, f.ROUTES)['later'][0]
Page(f'''<h1>Which Clover do you want?</h1>
<div class="check"><h3>Most people should build the base build: about ${round(float(f.BUILDS["Base"][1].strip("$")))} in all</h3>
<p>It’s the Clover on the cover, with lights, a CO₂ sensor and a light sensor. The price includes every part, a charger and shipping. Do you own a USB-C phone charger, thin wire and white PETG filament? Then it’s about <b>${round(float(f.BUILDS["Base"][2].strip("$")))}.</b></p>
<p><b>For that price it’s all white.</b> The pink planter and the green stems on the cover take a roll of PETG in each color, about ${2 * float(f.PARTS[f.FILAMENT].price):.0f} more for both.</p></div>
<p>You can also start smaller. Each line of this table includes the ones above it. Stop after any of them, use what you have, and add the rest later.</p>
{rows(('Build', 'What you get', 'Parts'), [
    ('<b>The board alone</b>', 'The whole app on every phone in the home. Nothing to solder.', f'${s[0][2]}'),
    ('<b>+ air</b>', 'CO₂, temperature and humidity', f'${s[1][2]}'),
    ('<b>+ room light</b>', 'The app shows how light the room is', f'${s[2][2]}'),
    ('<b>The base build:</b> + flowers, housing and charger', 'The cover of this guide. Two colored lights: a night light, a glow during a feed, and the status of Clover.', f'<b>{f.BUILDS["Base"][0]}</b>'),
    ('<b>With both extras</b>', 'Also air quality, and a clock that keeps the time in a power cut', f.BUILDS['Full'][0]),
], numbers=(2,))}
<p class="small">The table is without shipping. Prices are from December 22, 2026. Shipping is an estimate. Sales tax and tools aren’t included. The three small builds also need a charger (${f.PARTS[f.CHARGER].price}) and a cord cover (${f.PARTS[f.COVER].price}), if you have none. With both extras, the CO₂ sensor comes from DFRobot, where it costs $5 less.</p>
{warn('The flowers and the clock need the housing', 'The fuse of the flowers can get hotter than 100 °C, and the clock has a coin cell that a child can swallow. The housing covers both. So this guide doesn’t offer them as an open board for a nursery.')}
{check('You have a multimeter, or can borrow one. For everything but the board alone, this guide can’t do without it. A short circuit can’t be seen reliably by eye.', 'You have a soldering iron, or can use one at a makerspace.', 'You have a 3D printer, or know who will print the housing.', title='Before you order')}''', title='Before you start', kind='tight')


def routes():
    """A line for each version, worked out from the steps. It's called when every page is there."""
    out = []
    for name, v in V.VERSIONS.items():
        stages, leave = V.route(v)
        out.append((tick(), f'<b>{name}</b>', V.runs(stages), ', '.join(leave) or 'none'))
    return rows(('', 'Your Clover', 'Do these stages', 'In them, skip these steps'), out)


Page(f'''<h1>Your route</h1>
<p>Tick your line. Do its stages in order. A step that you skip also has a tag, such as {tag('No flowers? Skip it.')}</p>
<!--routes-->
<div class="info"><p><b>No flowers:</b> {md(skip).split('</b> ', 1)[1]} In the tables, leave out the lines that say {LAMPS.strip()}</p>
<p><b>You add the flowers later?</b> Delete the file <code>device.local.json</code> that you made in step 1.6, and load the program again without <code>--erase</code>. Page <!--later--> has the steps for everything that you can add later.</p></div>
{info('<b>Flowers, at the table only:</b> you can build and test the flowers before you have the housing. Use them only while you sit beside them, and unplug Clover when you leave. The fuse lies open and can get hotter than 100 °C.')}''', title='Before you start')


# ------------------------------------------------------------------ what you need
def buy(part):
    out = []
    for word, url in part.buy:
        short = url.replace('https://www.', '').replace('https://', '')
        short = short.replace('seeedstudio.com/Seeed-Studio-XIAO-ESP32C5-p-6609.html', 'seeedstudio.com, p-6609')
        out.append(f'<a href="{url}">{short.replace("/", "/<wbr>").replace("-", "-<wbr>")}</a>')
    return out


WHICH = {f.R330: '470 Ω', f.R10K: '10 kΩ', f.R47K: '47 kΩ', f.R100K: '100 kΩ', f.C100N: '100 nF', f.C100U: '100 µF', f.ORANGE: 'orange', f.BLACK: 'black', f.WHITE: 'white', f.BLUE: 'blue'}
SHARED = (f.R330, f.R10K, f.R47K, f.R100K, f.C100N, f.C100U, f.ORANGE, f.BLACK, f.WHITE, f.BLUE)


def card(no_, w=36, h=22):
    p = f.PARTS[no_]
    where = [url for (word, _), url in zip(p.buy, buy(p)) if no_ not in WHICH or word == WHICH[no_]]
    price = p.price.split(',')[0]
    price = '' if no_ in SHARED else f'${price}' if price[0].isdigit() else ''
    if no_ in (f.TIE, f.FOAM):
        price = 'same shop'
    many = 'as needed' if no_ == f.FOAM else f'{p.qty} ×'
    return (f'<div class="card"><div class="middle art">{things.icon(no_, w, h)}</div><div class="line">{no(no_)}<b>{many}</b><span class="price">{price}</span></div>'
            f'<h3>{p.name}</h3><p>{p.note}</p>' + (f'<p class="buy">{"<br>".join(where[:2])}</p>' if where else '') + '</div>')


def cards(numbers, across=4):
    return f'<div class="cards" style="grid-template-columns:repeat({across},1fr)">{"".join(card(n) for n in numbers)}</div>'


Page(f'''<h1>What you need: electronics</h1>
<p class="small">The pictures aren’t to scale. Prices are in US dollars, for a whole pack.</p>
{cards([f.XIAO, f.BOARD, f.CO2, f.LIGHT, f.QT, f.JEWEL, f.CHIP, f.FUSE])}
<ul class="small"><li><b>{f.XIAO}: Amazon’s page sells other XIAO boards too.</b> Choose <b>ESP32C5, 1PCS.</b> The metal lid has to say XIAO-ESP32-C5.</li>
<li><b>{f.FUSE}: order the fuse first.</b> It can take three weeks. It comes in a pack of 10, and Clover needs one.</li>
<li><b>{f.JEWEL}:</b> {md(f.row_of(f.PARTS[f.JEWEL])[3])}</li></ul>''', title='What you need')

Page(f'''<h1>What you need: small parts and power</h1>
{cards([f.R330, f.R10K, f.R47K, f.R100K, f.C100N, f.C100U, f.CHARGER])}
{cards([f.ORANGE, f.BLACK, f.WHITE, f.BLUE])}
<p class="small"><b>Prices:</b> ${f.PARTS[f.R330].price} for the four resistor packs together, ${f.PARTS[f.C100N].price} for both capacitor packs, and ${f.PARTS[f.ORANGE].price} for the four wires. You may own some of this. Any flexible wire of size 26 AWG will do. Keep to the colors.</p>''', title='What you need')

c = f.SCREWS
Page(f'''<h1>What you need: housing</h1>
{cards([f.M2, f.WALL_SCREW, f.TIE, f.FOAM, f.COVER, f.FILAMENT], 3)}
<p class="small">The wall screws, the tie and the foam are from a hardware shop, about $3 together. <b>The cover’s pink and green</b> take two more rolls of PETG, at about the same price each.</p>
<div class="row two"><div class="grow"><h2>Printed parts</h2>
<div class="cards mini">{''.join(f'<div class="card"><div class="middle art">{things.icon(n, 25, 19)}</div><div class="line">{no(n)}<b>{q} ×</b></div><h3>{word}</h3></div>' for n, (word, q) in f.PRINTED.items())}</div></div>
<div style="width:62mm"><h2>The {f.BASE_SCREWS} small screws</h2>{rows(('Part', 'Screws'), [(k, v) for k, v in c.items() if k not in ('Clock', 'Air quality sensor')] + [('<b>Together</b>', f'<b>{f.BASE_SCREWS}</b>')], numbers=(1,))}
<p class="small">The air quality sensor takes {c['Air quality sensor']} more, the clock {c['Clock']}.</p></div></div>''', title='What you need')

instead = [(md(a), md(b), md(c_).replace('in <code>device.local.json</code>.', 'before step 1.7: the box after 10.4 says how.')) for a, b, c_ in f.INSTEAD]
Page(f'''<h1>Extras, and other parts that fit</h1>
{cards([f.AIR, f.CLOCK, f.CELL, f.NFC])}
{warn('Coin cells and children', 'A child who swallows a coin cell can die within hours. Keep it locked away until stage 12. A screw then holds the cover in front of it.')}
<h2>If you can’t get a part</h2>
{rows(('Part', 'Use instead', 'Take care'), instead, 'small')}''', title='What you need')

TOOL = [('iron', 'solder', 'cutters', 'strippers'), ('goggles', 'meter', 'pen', 'tweezers'), ('laptop', 'cable', 'printer', 'driver'), ('drill', 'probe')]
flat = [t for r in TOOL for t in r]
Page(f'''<h1>Tools</h1>
<div class="cards tools" style="grid-template-columns:repeat(5,1fr)">{''.join(f'<div class="card"><div class="middle art">{things.icon(t, 29, 22)}</div><h3>{things.TOOLS[t][1]}</h3><p>{things.TOOLS[t][2]}</p></div>' for t in flat)}
</div><div class="info"><h3>Small things</h3><p><b>You need</b> tape to hold parts in place, a ruler with millimeters, a printer for one page, a pencil, a 2.5 mm drill bit for the perfboard, one for the wall anchors, and a damp sponge or brass wool for the iron’s tip.</p><p><b>Good to have:</b> a bright lamp, a heat-proof mat, a glue stick for the printer’s plate, sandpaper, a flat file and a knife.</p></div>
''', title='What you need')

# ------------------------------------------------------------------ skills
Page(f'''<h1>Safe at the table</h1>
<div class="row"><div class="middle" style="width:58mm">{things.icon('iron', 58, 36)}</div><div class="grow">{ticks(
    '<b>Unplug before you touch or solder.</b> Clover has no switch. If the cable is in, the board is live.',
    '<b>The iron is hotter than 300 °C.</b> Hold only its handle, put it back in its stand each time, and unplug it when you leave the table.',
    '<b>Open a window.</b> Don’t lean over the smoke. It comes from the flux in the solder and irritates your lungs.')}</div></div>
<div class="row"><div class="middle" style="width:58mm">{things.icon('goggles', 50, 34)}</div><div class="grow">{ticks(
    '<b>Wear eye protection.</b> Cut legs fly, and hot solder can spit. Hold the leg while you cut it.',
    '<b>Wash your hands afterwards.</b> Some solder contains lead. Don’t eat at the table.',
    '<b>Keep children and pets out</b> while the iron is hot, and pick up every leg you cut off.')}</div></div>
{warn('Never do this', '<b>Never connect a second supply.</b> Clover gets its power only through the XIAO’s own USB-C jack, from a normal USB-C phone charger or a computer. Two supplies at once can destroy the XIAO, or the computer.',
 '<b>Never connect orange, 5 V, to a sensor.</b> The sensors and the XIAO’s small pins take 3.3 V. 5 V can destroy them.',
 '<b>Never replace the fuse with a piece of wire,</b> or with a bigger one. It’s what protects the lights and the cables to them.',
 '<b>Never open or change the charger,</b> and never connect the wires to a wall socket.')}
{info('<b>If something smells odd, gets hot, softens or smokes:</b> pull the charger out of the wall first. Look for the cause afterwards.')}
''', title='Skills', kind='tight')

a, b = K.both_sides(at('XIAO', '5V'))
Page(f'''<h1>Find a hole on the perfboard</h1>
<p>A perfboard is a plate full of holes with a ring of metal round each. The holes aren’t connected with each other. They only connect where you solder a wire.</p>
<div class="row mid"><div>{K.count_front(at('XIAO', '5V')).svg(width=104)}</div><div class="grow"><p>There are 20 columns, <b>A to T,</b> and 14 rows, <b>1 to 14.</b></p><p>To find <b>{at('XIAO', '5V')}</b> on the front: start at the bottom left corner. Count five columns to the right: A, B, C, D, <b>E.</b> Stay in the bottom row, <b>1.</b></p></div></div>
<h2>On the back, everything is the other way round</h2>
<p>Turn the board over <b>like a page of a book,</b> so that the bottom edge stays at the bottom. Now column A is on the <b>right.</b> It’s the same hole with the same name.</p>
<div class="row space">{a.svg(width=78)}{b.svg(width=78)}</div>
{warn('Ignore what is printed on the back', 'The letters printed there run the other way: column A is printed T. The printed row numbers sit between two rows, and one may be wrong. So count up from the bottom row, and trust the marks that you make in stage 3.')}''', title='Skills', kind='tight')

j = K.joint_steps()
Page(f'''<h1>Solder a joint</h1>
<p>Solder is a metal that melts at the tip of the iron. It joins the part’s leg to the ring round the hole. The part sits on the front, and you solder on the <b>back.</b> Bend its legs apart a little, or hold it with tape, so that it doesn’t fall out.</p>
<div class="row three">{''.join(f'<div class="grow">{d.svg()}<p><b>{n}</b> {w}</p></div>' for n, (d, w) in enumerate(zip(j, (
    'Hold the tip against the ring <b>and</b> the leg for about two seconds.', 'Feed solder into the joint, not onto the iron. Stop when the ring is covered.', 'Take the solder away, then the iron. Hold still until it’s hard.')), 1))}</div>
{info('<b>Set the iron</b> to about 350 °C (660 °F), or 380 °C for solder without lead. <b>Before each few joints,</b> wipe the hot tip on the damp sponge or the brass wool, and melt a little solder on it. It should shine. A gray tip doesn’t pass on its heat.')}
<h2>Is it good?</h2>
<div class="row five">{''.join(f'<div class="grow">{d.svg()}<p class="small">{w}</p></div>' for d, _, w in K.joints())}</div>
{info('<b>To take solder off,</b> lay solder wick on the joint and press the iron on top. The braid soaks it up.', '<b>Longer than five seconds</b> on one joint lifts the ring off the board. Let it cool and try again.', '<b>Practice first.</b> The perfboards come in a pack of three. Solder ten cut-off legs onto a spare one.')}''', title='Skills')

l = K.lap_steps()
fa, fb = K.filled_hole()
Page(f'''<h1>Prepare and solder a wire</h1>
<div class="row two"><div class="grow">{K.strip_wire().svg()}<p><b>1</b> Cut the wire to its length. Take about <b>2 mm</b> of the rubber off each end with the wire strippers, without cutting the thin strands. Twist the strands.</p></div>
<div class="grow">{K.tin_wire().svg()}<p><b>2</b> Coat the bare end with a little solder. This is called tinning. A long bare end could touch the next joint.</p></div></div>
<h2>A wire onto a leg</h2>
<div class="row three">{''.join(f'<div class="grow">{d.svg()}<p><b>{n}</b> {w}</p></div>' for n, (d, w) in enumerate(zip(l, ('Lay the bare end against the leg, on the back. The leg is soldered already.', 'Heat both until the solder flows together. Add a little if you need it.', 'Hold still until it’s hard. Pull gently: it mustn’t move.')), 3))}</div>
<p>Up to four wires share one leg. Lay them on one after the other, from different sides.</p>
<h2>What the wires carry</h2>
{rows(('Color', 'Name', 'What it is'), [
    ('Orange', '5 V', 'Power straight from the charger. Only for the lights and their chip.'), ('White', '3.3 V, also 3V3', 'Power for the sensors. The XIAO makes it from the 5 V.'),
    ('Black', 'Ground, also GND', 'The way back for all of them. Everything shares it.'), ('Blue', 'Signals: SDA, SCL, data', 'SDA and SCL let the sensors talk to the XIAO. Data tells the lights what to show.')], 'small')}''', title='Skills', kind='tight')

Page(f'''<h1>Links, filled holes and long legs</h1>
<h2>A bare link, and holes for later</h2>
<div class="row two"><div class="grow">{fa.svg()}<p>Some holes hold no part yet: <b>{at('Lights', 'GND')} to {at('Lights', '5 V')}</b> and <b>{at('CO₂', '3V3')} to {at('Clock', 'GND')}.</b> Lay the link or wire flat across them, and fill each hole with solder. <b>Hold metal with tweezers.</b> It gets hot along its whole length.</p></div>
<div class="grow">{fb.svg()}<p>Later, melt that solder from the back, and push the tinned end of the new wire in from the front. The old wire on the back comes loose too: hold it down with tweezers until the solder is hard.</p></div></div>
<h2>Cut it short</h2>
<p>Afterwards cut the leg off just above the solder, no more than <b>2 mm</b> above the board. The housing has little room behind the board. <b>Keep the legs of the resistors.</b> They become the bare links in stages 5 and 6.</p>
{info('Keep wires and solder at least <b>3 mm away from the four corner holes,</b> where the screws go, and off the bare silver pads at the left and right edge.')}''', title='Skills', kind='large')

pieces = S.K_WAYS()
Page(f'''<h1>Which way round?</h1>
<p>Some parts have a direction. The wrong way round they don’t work, or break. These are all of them:</p>
<div class="cards ways" style="grid-template-columns:repeat(2,1fr)">
<div class="card">{pieces['chip']}<h3>{no(f.CHIP)} The chip</h3><p>One end has a <b>notch.</b> It points <b>left,</b> to column A. Leg 1 is below it, in {at('74AHCT14', '1')}.</p></div>
<div class="card">{pieces['cap']}<h3>{no(f.C100U)} The 100 µF capacitor</h3><p>The side with the <b>stripe</b> is minus, and goes into {at('100 uF', 'striped side, -')}. The long leg is plus, and goes into {at('100 uF', 'long leg, +')}. The wrong way round, it can <b>burst.</b></p></div>
<div class="card">{pieces['xiao']}<h3>{no(f.XIAO)} The XIAO</h3><p>Its parts face you, and its <b>USB-C jack points down,</b> off the bottom edge. The button marked B is at the top left.</p></div>
<div class="card">{pieces['cell']}<h3>{no(f.CELL)} The coin cell</h3><p>The side with the <b>+</b> stays in sight in its holder.</p></div>
</div>
{info('<b>The lights</b> have an <b>IN</b> and an <b>OUT.</b> The signal goes into the left flower at IN, comes out at OUT, and goes into the right one at IN.', '<b>Sensors:</b> each board has its four names printed in another order. Always go by the name.', '<b>Resistors, the fuse and the small 100 nF capacitors</b> have no direction. Either leg goes into either hole.')}''', title='Skills')

p1, p2 = at('XIAO', '5V'), at('XIAO', 'GND')
Page(f'''<h1>Use a multimeter</h1>
<p>A multimeter measures what your eyes can’t see. Black goes into the socket marked <b>COM,</b> and red into the one marked <b>V</b> or <b>Ω.</b> This guide uses three settings:</p>
<div class="row three">
<div class="grow middle">{K.dial('beep').svg()}<h3>Beep</h3><p>It beeps when the two tips are connected. <b>Only with the power off.</b> Touch the tips together to try it.</p></div>
<div class="grow middle">{K.dial('ohm').svg()}<h3>Ohms, Ω</h3><p>How hard it is for current to pass. 1 kΩ is 1000 Ω. <b>Only with the power off.</b></p></div>
<div class="grow middle">{K.dial('volt').svg()}<h3>DC volts, V</h3><p>The straight line with dashes, not the wave. This is the only one for a board that has power.</p></div></div>
<h2>Look for a short</h2>
<p>A <b>short circuit</b> is a connection that shouldn’t be there, such as a bridge of solder. On the back, hold one tip on the first joint and the other on the second.</p>
<ul><li><b>It should beep:</b> the two joints belong together. If it’s silent, one of them isn’t soldered well.</li>
<li><b>It must not beep:</b> they don’t belong together. If it beeps, look for a bridge between them.</li></ul>
{info('<b>Practice on a wire:</b> hold one tip on each end of a piece of bare wire. It beeps. Lift one tip, and it stops.')}''', title='Skills')

Page(f'''<h1>Read the meter</h1>
<p>Some meters choose the range by themselves. Others have several numbers round Ω and V. Then choose <b>the lowest number that’s higher than the reading you expect:</b></p>
{rows(('You expect', 'Set it to', 'In this guide'), [
    ('1 to 3 Ω', '<b>200</b> Ω', 'The fuse, in 7.3'), ('330 or 470 Ω', '<b>2k</b> Ω, also 2000', 'That resistor'), ('1.6 to 10 kΩ', '<b>20k</b> Ω', 'The sensors in stage 9, and the 10 kΩ resistor'),
    ('47 or 100 kΩ', '<b>200k</b> Ω', 'Those resistors'), ('0 to 5 V', '<b>20</b> V, with the straight line', 'Every voltage, in 8.4')])}
{info('<b>On 2k or 20k the number is in kΩ:</b> 4.70 is 4.7 kΩ, and 0.33 is 330 Ω.', '<b>1 or OL alone</b> isn’t a reading. The tips don’t touch metal, nothing connects the two places, or the range is too low.')}
<h2>Check a resistor</h2>
<p>Set the meter to Ω and hold one tip on each leg. The reading should be within 5 or so percent of the value on the pack. The stripes help too: <b>10 kΩ</b> brown, black, orange. <b>47 kΩ</b> yellow, violet, orange. <b>100 kΩ</b> brown, black, yellow. <b>330 Ω</b> orange, orange, brown. <b>470 Ω</b> yellow, violet, brown.</p>
{warn('No multimeter?', f'Borrow one, or build only the board alone. A lamp and a magnifier show many bridges, and not all. A bridge between {p1} and {at("XIAO", "3V3")} destroys the XIAO and the sensors the moment you plug it in. Nothing but a meter finds it for certain.')}''', title='Skills')

sc = K.screw_in()
Page(f'''<h1>Screws into plastic</h1>
<p>The housing has no metal threads or inserts. The small screws {no(f.M2)} are self-tapping: they cut their own thread into the printed posts.</p>
<div class="row three">{''.join(f'<div class="grow middle">{d.svg()}<p>{w}</p></div>' for d, w in zip(sc, ('Set the screw upright on its hole.', 'Turn it in slowly. Stop when its head sits on the board and it feels <b>snug.</b>', 'Too far: the thread breaks, and the screw turns without holding.')))}</div>
{info('<b>To put a screw back into an old hole,</b> first turn it backwards until it drops a little. It has found its old thread. Then tighten it.', '<b>If a screw turns without holding,</b> push a thin strip of plastic into the hole and drive the screw in again.')}
{unproven('How well the screws hold in the plastic, and how often they can come out and go back. The fit test in stage 2 tells you about your printer and your screws.')}''', title='Skills', kind='large')
