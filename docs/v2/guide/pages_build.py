"""The build, stage by stage: from the XIAO on the table to Clover on the wall."""
import re

import boards as B
import facts as f
from kit import Page, check, info, link_lines, md, no, rows, start, step, tick, ticks, typed, unproven, warn, wire_lines
from lines import NEW, OLD, TABLE, draw
from models import antenna, box, styled, xiao
import models as M
import scenes as S
import sketches as K
import things

at, pair, wiring = f.where, f.pair, f.wiring
BY_STAGE = {n: [i for i, (_, s) in enumerate(wiring.LINKS) if s == n] for n in (1, 2)}
W_BY = {n: [i for i, w in enumerate(wiring.WIRES) if w[2] == n] for n in (1, 2)}


def to(one):
    """The two holes of a part, as words."""
    a, b = pair(one)
    return f'<b>{a}</b> and <b>{b}</b>'


# ------------------------------------------------------------------ 1
def antenna_on():
    """The antenna's plug above the round socket of the XIAO."""
    x, y = M.real.SOCKET
    z = M.e.XIAO + 1.6
    lead = M.wire([(x, y, z + 13), (x - 6, y + 2, z + 13), (x - 18, y + 1, z + 10), (x - 27, y - 5, z + 6), (x - 36, y - 6, z + 3)], .56, 12)
    new = [(M.cyl_n(x, y, z + 11, z + 13, 1.7, 24), M.MID), (lead, M.DARK), (box(x - 76, x - 36, y - 16, y + 4, z + 2, z + 2.4), M.WARM)]
    d = draw(styled(xiao(plug=False), OLD) + styled(new, NEW), TABLE, height=52)
    d.arrow(d.at(x + 3, y, z + 12), d.at(x + 3, y, z + 1.5), width=1.5)
    return d


Page(start(1, 'The XIAO is a small computer, and the brain of Clover. You load Clover’s program onto it before you solder anything, so that you know it works.', ('laptop', 'cable'))
     + step('1.1', 'Press the <b>antenna’s</b> small round plug onto the round socket of the XIAO. Push straight down, until it clicks.', antenna_on(), parts=[(f.XIAO, 1)],
            more='Do this <b>once.</b> The socket wears out quickly. Without the antenna, Clover’s Wi-Fi is very weak. The two black strips stay in the bag until stage 4.')
     + step('1.2', 'Install these three programs on your computer. Each page has a download for Windows, Mac and Linux.',
            more=rows(('Program', 'Where', 'What it’s for'), [
                ('<b>Python</b> 3.10 or newer', '<a href="https://www.python.org/downloads/">python.org/downloads</a>', 'Runs Clover’s helper program'),
                ('<b>Node</b> 24', '<a href="https://nodejs.org">nodejs.org</a>', 'Builds the app for your phones'),
                ('<b>Arduino IDE</b> 2', '<a href="https://www.arduino.cc/en/software">arduino.cc/en/software</a>', 'Loads programs onto the XIAO. The smaller Arduino CLI will do too.')], 'small'))
     + step('1.3', 'Download the project, and unpack the file.',
            more='<a href="https://github.com/matthewdowns/clover-nursery-companion/archive/refs/heads/v2.zip">github.com/matthewdowns/clover-nursery-companion/archive/refs/heads/v2.zip</a>'), stage=1, kind='tight')

Page(step('1.4', 'Open a <b>terminal</b> in the unpacked folder.',
          more='A terminal is a window where you type commands. <b>Windows:</b> open the folder, right-click an empty place in it, and choose <b>Open in Terminal.</b> <b>Mac:</b> right-click the folder and choose <b>Services, New Terminal at Folder.</b>')
     + step('1.5', 'Connect the XIAO to the computer with the <b>data cable.</b> Type these lines, one at a time. Press Enter after each, and wait until it’s done.',
            more=typed('python3 tools/v2.py setup', 'python3 tools/v2.py upload --erase') + '<b>On Windows,</b> type <code>py</code> in place of <code>python3</code>, here and everywhere in this guide. The first line downloads the tools for the XIAO, so it can take a while.')
     + warn('Type --erase only this one time', 'It clears the program that a new XIAO comes with. Later it would also erase everything that Clover has logged. To load the program again, type <code>python3 tools/v2.py upload</code>')
     + step('1.6', 'Print Clover’s <b>setup card.</b> Open this file from the folder with your browser, and print it:', more=typed('build/hotspot-card.html') + 'You need its first code in stage 15. It also has the password of Clover’s own Wi-Fi.'), stage=1)
Page(step('1.7', 'Ask Clover how it is. Type the first line, and wait for an answer. Then type <code>status</code> and press Enter.',
            more=typed('python3 tools/v2.py monitor', 'status') + 'The first line of its answer begins with <b>Clover 2.</b> To leave the monitor, press <b>Ctrl</b> and <b>C</b> together.')
     + '<p>The answer looks like this. The numbers will differ:</p>' + typed('Clover 2.0.0-dev (core milestone 7: records and web)', 'Up 0 d 00:00:41, last reset: power on', 'Memory: heap 300 KB free, PSRAM 8192 KB free', 'Wi-Fi: idle, no home network saved', '...', sees=True)
     + info('<b>The line that begins with Parts</b> says <code>absent</code> or <code>faulty</code> beside each sensor. That’s right: none is connected yet.')
     + check('<code>status</code> gives an answer.', 'You have the setup card.', 'The XIAO is unplugged.', wrong='use another cable first. Many cables can only charge. Then see page <!--help-->, “The computer doesn’t see the XIAO.”')
     + info('<b>Only want the board alone?</b> You’re done building. Plug the XIAO into a phone charger and go to stage 15. Keep it dry, and away from your baby and from metal.'), stage=1)

# ------------------------------------------------------------------ 2
Page(start(2, 'The housing has seven kinds of printed part. A library, a makerspace or a printing service can print them too: give them the files and this page.', ('printer',))
     + step('2.1', 'Print the <b>fit test</b> first. The files are in the folder <code>hardware/v2</code> of the project.', '<div class="middle">' + S.fit_scene() + '</div>',
            more='It takes 11 g of plastic, and shows whether the real parts will fit. Use the same filament and settings as for the real ones.')
     + '<h3>Try all three</h3>'
     + ticks('<b>The two corners.</b> Turn one over, press it down a little low, and slide it up. It goes in by hand and doesn’t rattle.',
             f'<b>The screw holes</b> are marked 15, 17 and 19. Drive a small screw {no(f.M2)} into each. <b>17</b> should bite well and not split.',
             '<b>The windows</b> are marked 4, 6, 8 and 10. Hold them over your phone’s light. <b>6</b> should glow evenly.')
     + info('<b>If another number fits better,</b> the file <code>hardware/v2/README.md</code> says what to change before you print the rest. If the corners are only a little tight, sand the slope inside.'), stage=2, skip='No housing? Skip it.')

files = f.table(f.HOUSING, '## Print')
Page(step('2.2', 'Print the real parts.', more=rows(('File', 'Parts in it', 'Plastic', 'On the plate'), [tuple(md(c) for c in r) for r in files[1:]], 'small'),
          parts=[(f.FILAMENT, 'about 100 g')])
     + '<h3>Settings for all files</h3>'
     + rows(None, [('Nozzle', '0.4 mm'), ('Layers', '0.2 mm, the first one too'), ('Walls', '3'), ('Infill', '15 %'), ('Supports', '<b>Off.</b> Keep the parts turned as they are in the file.')])
     + info('<b>The arch file asks for two filaments.</b> With one color, print <code>stl/arch-plain.stl</code> in its place.'), stage=2, skip='No housing? Skip it.')
Page('<h2>The filament</h2>' + ticks('<b>White PETG prints everything.</b> The base has to be PETG: PLA can soften next to the electronics.',
             'The arch needs a <b>light, plain</b> filament. Dark or glitter filament hides the flowers. The masks and liners have to be white.',
             'On a smooth plate, rub glue stick on it first. PETG can stick so hard that it tears the plate.')
     + '<h2>What you should have now</h2>' + '<div class="cards mini">' + ''.join(f'<div class="card"><div class="middle art">{things.icon(n, 36, 27)}</div><div class="line">{no(n)}<b>{q} ×</b></div><h3>{word}</h3></div>' for n, (word, q) in f.PRINTED.items()) + '</div>'
     + unproven('Nobody has printed these files. The time is an estimate by a slicing program: about 13 hours for everything on an older printer, and about 4 on a fast new one.')
     + check('You have 1 base, 1 Boot key, 3 washers, 1 arch, 1 planter, 2 liner rings and 2 petal masks.', 'The arch’s corner of the fit test slides onto the base’s corner.', wrong='change the size as <code>README.md</code> in the same folder says, and print the fit test again.'),
     stage=2, skip='No housing? Skip it.', kind='tight')

# ------------------------------------------------------------------ 3
corner = B.Map(88, back=True)
for say, spot, size in (('A', 'A13', 9), ('T', 'T13', 9), ('14', 'C14', 6), ('1', 'C1', 6)):
    x, y = corner.of(spot)
    corner.text(x, y + size * .3, say, size, colour=K.ACCENT)
Page(start(3, 'You mark the board so that you always know which hole is which.', ('pen',))
     + step('3.1', 'Turn the board so that its printed letter <b>A</b> is at the <b>top left.</b> This side is the <b>front.</b>', B.front(80), parts=[f.BOARD],
            more='Row 14 is at the top, and row 1 at the bottom.')
     + step('3.2', 'Turn it over like a page. Write <b>A</b> and <b>T, 1</b> and <b>14</b> on the back with the pen, as here.', corner.svg(),
            more='A is on the <b>right</b> now. Ignore the letters that are printed there.'), stage=3)

ALL = ['headers', '100k', '47k', '10k', '330', '74AHCT14', '100 nF, small', '100 nF', '100 uF', 'Fuse']
Page(step('3.3', 'Compare the front with this picture. Every part has its place.', B.front(112, new=['XIAO' if x == 'headers' else x for x in ALL]),
          more='You can push the parts in to try them. Don’t solder yet. Take them out again before stage 4.')
     + rows(('', 'Part', 'Holes'), [
         (no(f.XIAO), 'The two black strips, for the XIAO', 'E1 to E7, and K1 to K7'),
         (no(f.R100K), 'Resistor 100 kΩ', to('100k')), (no(f.R47K), 'Resistor 47 kΩ', to('47k')), (no(f.R10K), 'Resistor 10 kΩ', to('10k')), (no(f.R330), 'Resistor 330 Ω', to('330')),
         (no(f.CHIP), '74AHCT14 chip, notch to the left', f'{at("74AHCT14", "1")} to {at("74AHCT14", "7")}, and {at("74AHCT14", "14")} to {at("74AHCT14", "8")}'),
         (no(f.C100N), 'Two capacitors 100 nF', f'{to("100 nF, small")}, and {to("100 nF")}'),
         (no(f.C100U), 'Capacitor 100 µF', f'long leg <b>{at("100 uF", "long leg, +")}</b>, stripe <b>{at("100 uF", "striped side, -")}</b>'), (no(f.FUSE), 'Fuse', to('Fuse'))], 'small')
     + check('A is at the top left on the front, and at the right on the back.', 'The chip has <b>AHCT</b> in its name. A chip that says only HC doesn’t do the job.', wrong='turn the board over and start again at 3.1.'), stage=3, kind='tight')

# ------------------------------------------------------------------ 4
Page(start(4, 'Low parts go first. Each one goes in from the front, and you solder it on the back.', ('iron', 'solder', 'cutters', 'goggles', 'meter'))
     + step('4.1', 'Push the <b>long</b> ends of the two black strips into <b>E1 to E7</b> and <b>K1 to K7.</b>', S.board([], ['headers'], width=76),
            more='The black plastic stays on the front. These strips are called headers. They came with the XIAO.')
     + step('4.2', 'Rest the XIAO on top to hold them straight. Turn it all over, and solder the 14 pins on the <b>back.</b>', S.board(['headers'], ['XIAO'], width=76),
            more='Don’t solder the XIAO itself yet. Hold its antenna aside.'), stage=4)

Page(step('4.3', 'Lift the <b>XIAO</b> off again, and put it away until stage 8.', S.lift_xiao(),
          more='If it won’t come off, look for solder on its side of the pins.')
     + step('4.4', f'Bend the legs of a <b>100 kΩ</b> resistor, and push it into {to("100k")}. Solder both legs on the back, and cut them short.', S.board(['headers'], ['100k'], width=104), B.front(66, new=['100k'], done=['XIAO'], crop=(9, 17, 1, 7)),
            parts=[f.R100K], more='Measure it first: set the meter to Ω. Resistors have no direction. <b>Keep the cut legs</b> of all four resistors.'), stage=4)
Page(step('4.5', f'<b>47 kΩ</b> goes into {to("47k")}.', S.board(['headers', '100k'], ['47k'], width=104), B.front(66, new=['47k'], done=['XIAO', '100k'], crop=(9, 17, 1, 7)), parts=[f.R47K], more='It’s right above the first one. Don’t swap the two.')
     + step('4.6', f'<b>10 kΩ</b> goes into {to("10k")}.', S.board(['headers', '100k', '47k'], ['10k'], width=104), B.front(66, new=['10k'], done=['XIAO'], crop=(0, 6, 6, 12)), parts=[f.R10K]), stage=4)
chip_done = ['headers', '100k', '47k', '10k', '330']
Page(step('4.7', f'<b>330 Ω</b> goes into {to("330")}. If yours says 470 Ω, that’s fine.', S.board(['headers', '100k', '47k', '10k'], ['330'], width=104), B.front(66, new=['330'], done=['XIAO', '10k'], crop=(5, 13, 6, 12)), parts=[f.R330])
     + step('4.8', f'Push the <b>chip</b> into {at("74AHCT14", "1")} to {at("74AHCT14", "8")}. Its <b>notch</b> points left, to column A.', S.board(chip_done, ['74AHCT14'], width=104), B.front(72, new=['74AHCT14'], done=['10k', '330'], crop=(0, 11, 8, 14)), parts=[f.CHIP],
            more='Leg 1 goes into E10. If the legs stand too wide, press each row against the table until it’s straight. Then solder all 14 legs.'), stage=4)
Page(step('4.9', f'Push a <b>100 nF capacitor</b> into {to("100 nF, small")}.', S.board(chip_done + ['74AHCT14'], ['100 nF, small'], width=104), B.front(68, new=['100 nF, small'], done=['XIAO', '100k', '47k'], crop=(9, 17, 1, 7)), parts=[f.C100N],
          more='Spread its legs to reach. Either leg can go into either hole.')
     + step('4.10', f'Push the other one into {to("100 nF")}.', S.board(chip_done + ['74AHCT14', '100 nF, small'], ['100 nF'], width=104), B.front(68, new=['100 nF'], done=['74AHCT14'], crop=(0, 7, 8, 14)), parts=[f.C100N]), stage=4)
late = chip_done + ['74AHCT14', '100 nF, small', '100 nF']
plus, minus = at('100 uF', 'long leg, +'), at('100 uF', 'striped side, -')
Page(step('4.11', f'<b>100 µF capacitor:</b> the <b>long leg</b> goes into <b>{plus}</b>, and the side with the <b>stripe</b> into <b>{minus}.</b>', S.board(late, ['100 uF'], width=104), B.front(68, new=['100 uF'], done=['74AHCT14'], crop=(9, 17, 5, 14)), parts=[f.C100U],
          more='Lay it down on the board, towards the bottom edge, and then solder it.')
     + warn('The wrong way round, it can burst', f'Look twice: the stripe is over {minus}.')
     + K.cap_ways(plus, minus), stage=4)
Page(step('4.12', f'Push the yellow <b>fuse</b> into {to("Fuse")}. Bend it so that it lies flat, pointing up the board.', S.board(late + ['100 uF'], ['Fuse'], width=88), B.front(46, new=['Fuse'], done=['XIAO', '10k'], crop=(0, 7, 1, 10)), parts=[f.FUSE],
            more='Leave a gap of about half a millimeter under it. It gets hot when it works, so nothing may touch it.')
     + step('4.13', 'Turn the board over. Cut every leg to <b>2 mm or less.</b>', '<div class="middle">' + S.board_back(ALL) + '</div>', more='Wear eye protection. Hold each leg while you cut it.')
     + check('Every leg on the back is a small shiny cone.', 'The chip’s notch points left on the front.', f'The capacitor’s stripe is over {minus}.', 'No solder is on the four corner holes, or on the silver pads at the left and right edge.',
             'You kept the eight cut legs of the resistors.', 'The iron is off, if you stop here for today.', wrong='heat the joint again, and add solder or take it off, as on page <!--joint-->.'), stage=4, kind='tight')


# ------------------------------------------------------------------ 5 and 6
def way(words):
    return f'<p>{words}</p>'


Page(start(5, 'Orange carries 5 V to the lights. Black is ground. All of them lie on the <b>back.</b>', ('iron', 'solder', 'cutters', 'strippers', 'meter'))
     + step('5.1', 'Solder links <b>a</b> and <b>b.</b>', more='A link is a cut-off resistor leg. It lies flat on the back, against the legs of the parts. The eight legs that you kept should be enough for all 12 links.')
     + B.back(150, links=BY_STAGE[1]).svg() + link_lines(BY_STAGE[1])
     + info('<b>How to test a link or a wire:</b> set the meter to beep, and hold its tips on the two <b>legs,</b> not on the wire. When it beeps, tick the line.'), stage=5)
Page(step('5.2', 'Solder the orange wires, <b>1 to 4.</b>', more=f'Lay each one as in the picture. {at("Lights", "5 V")} holds no part yet: lay wire 3 on it and fill the hole with solder.', parts=[(f.ORANGE, '175 mm')])
     + B.back(160, wires=[0, 1, 2, 3], done_links=[0, 1]).svg() + wire_lines([0, 1, 2, 3]), stage=5)
Page(step('5.3', 'Solder the first black wires, <b>5 to 8.</b>', more=f'{at("Lights", "GND")} holds no part yet. Fill it with solder, as you did with {at("Lights", "5 V")}.', parts=[(f.BLACK, '305 mm')])
     + B.back(168, wires=[4, 5, 6, 7], done_links=[0, 1], done_wires=[0, 1, 2, 3]).svg() + wire_lines([4, 5, 6, 7]), stage=5)
Page(step('5.4', 'Solder the other black wires, <b>9 to 12.</b>', more=f'{at("CO₂", "GND")} holds no part yet. Fill it with solder too.', again=[(f.BLACK, 'the rest')])
     + B.back(136, wires=[8, 9, 10, 11], done_links=[0, 1], done_wires=list(range(8))).svg() + wire_lines([8, 9, 10, 11])
     + check('You ticked 2 links and 12 wires.', 'Each wire beeps between its two legs.', 'No wire lies across a corner hole.', wrong='solder that end again. It’s the joint, not the wire, almost every time.'), stage=5, kind='tight')
first, last = BY_STAGE[2][:6], BY_STAGE[2][6:]
before = dict(done_links=[0, 1], done_wires=list(range(12)))
Page(start(6, 'These carry the signals to the lights, and the four sensor places.', ('iron', 'solder', 'cutters', 'strippers', 'meter'))
     + step('6.1', 'Solder links <b>c to h.</b>', more='Use the cut-off legs. Most of these joints are neighbors, so a leg of 5 mm is enough, or a drop of solder that joins two rings on purpose.')
     + B.back(124, links=first, **before).svg() + link_lines(first), stage=6, kind='tight')
Page(step('6.2', 'Solder links <b>i to l.</b> Each one joins four holes in a row.', more='No part sits in these 16 holes yet. Lay the bare leg flat across all four, and fill each hole with solder. The four rows are close together: they must not touch.')
     + B.back(168, links=last, done_links=[0, 1, *first], done_wires=list(range(12))).svg() + link_lines(last), stage=6)
Page(step('6.3', 'Solder the last four wires, <b>13 to 16.</b>', more=f'Two of them are blue and lie side by side. Finish one before you start the other. {at("Lights", "data")} is the last empty hole: fill it with solder.', parts=[(f.WHITE, '50 mm'), (f.BLUE, '125 mm')])
     + B.back(130, wires=[12, 13, 14, 15], done_links=list(range(12)), done_wires=list(range(12))).svg() + wire_lines([12, 13, 14, 15])
     + check('You ticked all 12 links and all 16 wires.', 'No bare wire is longer than 2 mm, except in the links.', 'No joint on the back is higher than 2 mm.', wrong='fix it now. The next stage looks for the faults that you can’t see.'), stage=6, kind='tight')

# ------------------------------------------------------------------ 7
probe = B.Map(150, back=True)
for run, _ in wiring.BRIDGES:
    for one in run.split():
        for h in one.split('-'):
            probe.pad(h)
silent = [(tick(), ', '.join(f'<b>{p.replace("-", " and ")}</b>' for p in run.split()), md(harm)) for run, harm in wiring.BRIDGES]
Page(start(7, 'A fault that you find now costs nothing. With power on, some of them destroy the XIAO.', ('meter',))
     + step('7.1', 'Nothing is plugged in, and the XIAO is still off. Set the meter to <b>beep.</b> Touch these pairs on the <b>back.</b> A short chirp is fine.', '<div class="middle">' + probe.svg() + '</div>')
     + '<p>The next page lists the pairs. Hold one tip on each joint of a pair.</p>', stage=7)
BEEP = [re.findall(r'\| (.*?) \| (.*?) \|', line)[0] for line in f.wiring.tables(f.USED, f.ROUTES)['beeps'][2:]]
OHM = [tuple(md(c) for c in r) for r in f.rows_after('| Between')]
Page('<h2>None of these may beep</h2>' + rows(('', 'Pairs', 'If they’re joined'), silent)
     + step('7.2', 'Now the pairs that belong together. Hold one tip on the first hole, and touch each of the others.') + '<h2>All of these should beep</h2>'
     + '<div class="pairs">' + ''.join(rows(('', 'From', 'To each of'), [(tick(), f'<b>{a}</b>', b) for a, b in part]) for part in (BEEP[:7], BEEP[7:])) + '</div>', stage=7, kind='tight')
Page(step('7.3', 'Set the meter to <b>ohms, Ω.</b> Compare the readings.') + rows(('', 'Between', 'Reading'), [(tick(), *r) for r in OHM])
     + check('Nothing beeps that shouldn’t, and everything beeps that should.', 'All five ohm readings match.', f'Chip: notch to the left. 100 µF: stripe over {minus}.',
             wrong='find the fault, fix it, and do this whole stage again. Don’t plug it in.'), stage=7, kind='tight')

# ------------------------------------------------------------------ 8
Page(start(8, 'Now the XIAO goes on for good. Taking 14 pins off again is hard, so look twice.', ('iron', 'solder', 'meter'))
     + step('8.1', 'Put the <b>XIAO</b> on its pins. Its parts face you, and its <b>USB-C jack points down,</b> off the bottom edge.', S.board(ALL, ['XIAO'], width=124, up=16),
            more='The button marked <b>B</b> is at the top left, and <b>R</b> at the top right.', again=[(f.XIAO, 'the XIAO')])
     + f'<div class="row three">{S.xiao_ways()}</div>', stage=8)
EIGHT = (step('8.3', 'Rest the board on something dry that isn’t metal, with the XIAO on top. Plug the <b>charger</b> into the wall and into the XIAO.', parts=[f.CHARGER], more='No sensor and no light is connected yet.')
     + warn('A smell, smoke, or a part that gets hot?', 'Pull the charger out of the wall at once. Go back to stage 7.'))
Page(step('8.2', 'Solder the 14 short pins from the <b>front.</b>', more='Keep solder off the two buttons and the antenna’s socket. Then set the meter to beep.')
     + ticks('No two neighboring pins of the XIAO beep.', f'<b>{at("XIAO", "5V")} and {at("XIAO", "3V3")}</b> don’t beep.')
     + EIGHT, stage=8)
volt = f.rows_after('| Red probe on')
where_to = B.Map(136)
for one in ALL:
    where_to.part('XIAO' if one == 'headers' else one)
gnd = at('XIAO', 'GND')
spots = [re.match(f.HOLES, f.plain(r[0]))[0] for r in volt]
where_to.pads([h for h in f.USED if h not in spots and h != gnd], 'done')
where_to.pads([gnd, *spots])
Page(step('8.4', f'Set the meter to <b>DC volts.</b> Hold the black tip on <b>{gnd}.</b> Touch these holes with the red tip, one after the other.', '<div class="middle">' + where_to.svg() + '</div>',
            more=f'Don’t let the red tip slip onto {gnd}: that shorts the charger.')
     + rows(('', 'Red tip on', 'Reading'), [(tick(), *(md(c) for c in r)) for r in volt])
     + check('Every reading matches.', 'The charger is out of the wall again.', wrong='unplug it. Page <!--help--> says where to look for each wrong reading.'), stage=8, kind='tight')

# ------------------------------------------------------------------ 9
SENSOR = f.rows_after('| Sensor | Prepare')
ohms = ['4.7 kΩ', '2.4 kΩ', '1.9 kΩ', '1.6 kΩ']
assert all(x in f.SOURCE for x in ohms)
Page(start(9, 'One sensor at a time, with a test after each. You can leave out any of them.', ('iron', 'solder', 'cutters', 'strippers', 'meter', 'laptop', 'cable'))
     + '<h2>How every sensor goes on</h2>'
     + f'<div class="row mid"><div style="width:80mm">{K.filled_hole()[1].svg()}</div><div class="grow"><p>Each sensor has its own column: 3V3, the power, in row 4. SDA in row 5. SCL in row 6. GND, ground, in row 7.</p>'
       '<p>Coat the wire’s end with solder. Melt the solder in the hole from the back, and push the wire in from the front.</p></div></div>'
     + warn('Unplug first, every time', 'Never solder while the cable is in.')
     + '<h2>After each sensor, do these five things</h2>'
     + ticks('<b>Unplugged.</b> Set the meter to Ω, red tip on <b>Q4,</b> black tip on <b>Q5.</b> Then black on <b>Q6.</b> Both read about the value that the sensor’s step says.',
             'Set it to beep. <b>Q4, Q5, Q6</b> and <b>Q7</b> don’t beep with each other.',
             'Plug the XIAO into the computer. Type <code>python3 tools/v2.py monitor</code>, and then <code>i2c scan</code>',
             'The sensor’s <b>address</b> is in the list. An address begins with <code>0x</code>.',
             'Unplug it again.')
     + info(f'<b>If the reading doesn’t change or the address is missing,</b> one of its four wires isn’t connected, or two are swapped. SDA and SCL are the easy ones to swap.', 'The readings are for this order. If you leave one out, they’ll be higher.'), stage=9, kind='tight')


def sensor_step(number, part, column, name, words, address, reading, order, colours, length, count, more=(), parts=()):
    return (step(number, words, parts=[part, *parts], more=more)
            + f'<div class="row mid"><div>{K.sensor_wires(column, order, colours).svg(width=122)}</div><div class="grow">'
            + rows(('', 'Wire', 'From', 'To'), [(tick(), colours[pin], word.replace('sensor ', ''), f'<b>{at(name, pin)}</b>') for word, pin in order], 'small') + '</div></div>'
            + f'<div class="info"><p><b>Test:</b> about <b>{reading}</b> from Q4 to Q5 and from Q4 to Q6. <code>i2c scan</code> lists <b><code>{address}</code></b>. {length}</p></div>')


cable_co2, cable_light = [{k: f.plain(v) for k, v in zip(('3V3', 'SDA', 'SCL', 'GND'), r[2:6])} for r in SENSOR[:2]]
loose = {'3V3': 'white', 'SDA': 'blue', 'SCL': 'blue', 'GND': 'black'}
names = lambda first: [(first, '3V3'), ('GND', 'GND'), ('SCL', 'SCL'), ('SDA', 'SDA')]
Page(sensor_step('9.1', f.CO2, 'Q', 'CO₂', 'Cut the <b>CO₂ sensor’s</b> cable to <b>180 mm,</b> and keep the end with the <b>white plug.</b> Solder its four wires to column <b>Q.</b>', '0x64', ohms[0],
                 [('sensor ' + dict(SDA='SDA', SCL='SCL', GND='GND').get(p, '3V3'), p) for p in reversed(cable_co2)], cable_co2, '', 1,
                 'The two tiny switches on the sensor stay <b>off.</b> Strip the four cut ends, and plug the cable into the sensor.')
     + sensor_step('9.2', f.LIGHT, 'R', 'Light', 'Cut the <b>QT cable</b> to <b>150 mm,</b> with one plug on it. Solder its wires to column <b>R.</b>', '0x10', ohms[1],
                   [('sensor ' + p, p) for p in reversed(cable_light)], cable_light, '', 1, 'Plug it into the upper socket of the light sensor. Colors can differ: compare each wire with the name on the sensor, using the meter.', parts=[f.QT]), stage=9, kind='tight sensors')
Page(sensor_step('9.3', f.AIR, 'S', 'Air', '<b>Extra: air quality.</b> Cut four wires of <b>90 mm:</b> 1 white, 2 blue, 1 black. Solder them to the sensor, then to column <b>S.</b>', '0x59', ohms[2], names('VIN'), loose, '', 1,
                 'The names are on the side with the chip. Let no wire stand out more than 1.5 mm behind the sensor.')
     + sensor_step('9.4', f.CLOCK, 'T', 'Clock', '<b>Extra: the clock.</b> Cut four wires of <b>90 mm,</b> as before. Solder them to its first four holes, then to column <b>T.</b>', '0x68', ohms[3], names('VCC'), loose, '', 1,
                   'Don’t use the pins that come with it. Leave the coin cell out for now.'), stage=9, kind='tight sensors', skip='Extras. Skip what you don’t have.')
Page(warn('Two blue wires on each extra', 'SDA and SCL are both blue. Solder both ends of one wire before you start the other. If they’re swapped, no sensor answers.')
     + info('<b>A light on a sensor that stays on</b> would shine in the dark nursery. Put a dot of black tape on it.')
     + '<h2>Everything together</h2>' + step('9.5', 'Plug it into the computer once more, open the monitor, and type both commands.', more=typed('i2c scan', 'sensors'))
     + check('<code>i2c scan</code> lists the address of each sensor that you added.', '<code>sensors</code> says <b>ok</b> beside each, with a number that can be true. The first minutes it may say <b>warming up.</b>', 'It’s unplugged again.',
             wrong='pull or unsolder the last sensor that you added and scan again. Page <!--help--> has more.')
     + rows(('Address', 'Sensor', 'Column'), [(f'<code>{f.plain(a)}</code>', md(b).split('.')[0], c) for (a, b), c in zip(f.rows_after('| Address'), 'QRST')])
     + unproven('With all four sensors, their resistors together ask a little more current of the chips than they promise: 3.3 mA in place of 3. If sensors come and go only when all four are on, take the clock off. The file <code>docs/v2/wiring.md</code> says how to keep it.'), stage=9)

# ------------------------------------------------------------------ 10
LAMP = f.rows_after('| From | To | Wire')
Page(start(10, 'Each flower is a round board, called a Jewel. Left and right are as you see them from the <b>front.</b>', ('iron', 'solder', 'cutters', 'strippers', 'meter'))
     + step('10.1', 'Cut six wires. Solder them to the <b>backs</b> of the Jewels, and to the main board.', K.light_wires(), parts=[(f.JEWEL, 2)],
            more='This picture shows the names, not the true places. <b>Go by the names</b> on your Jewel. PWR may be called 5V DC Power, IN Data Input, and OUT Data Out.')
     + rows(('', 'From', 'To', 'Wire', 'Cut to'), [(tick(), *(md(c) for c in r)) for r in LAMP], 'small'), stage=10, skip='No flowers? Skip it.', kind='tight')
A, D, G_ = at('Lights', '5 V'), at('Lights', 'data'), at('Lights', 'GND')
Page('<h2>While you solder 10.1</h2>'
     + ticks('Push each bare end in from the back, solder it there, and cut off what comes out at the front.',
             '<b>Both orange wires share the PWR hole</b> of the left Jewel. Twist their ends together first.',
             'It has two GND holes, one for each black wire. One of them is right beside OUT: no bridge there.')
     + step('10.2', 'Check them with the meter on <b>beep,</b> with nothing plugged in.')
     + ticks(f'<b>{A}</b> beeps with PWR on both Jewels.', f'<b>{G_}</b> beeps with GND on both Jewels.', f'<b>{D}</b> beeps with IN on the left Jewel, and with nothing on the right one.',
             'OUT on the left Jewel beeps with IN on the right one, and doesn’t beep with GND.', f'<b>{A}, {D}</b> and <b>{G_}</b> don’t beep with each other.'), stage=10, skip='No flowers? Skip it.')
Page(step('10.3', 'Lay the Jewels on the table so that they face up and touch nothing. Plug the XIAO into the computer. The lights should stay <b>dark.</b>')
     + step('10.4', 'Open the monitor and start the light test.', more=typed('lights test') + 'The left flower’s middle light shows red, green, blue and white. Then its ring does the same, then the right flower. At the end all of them light up for 3 seconds. Then type:' + typed('lights off'))
     + warn('They are bright', 'Don’t look straight into them from close by.')
     + check('The lights stayed dark when you plugged it in.', 'Left came first, then right.', 'The colors came in the right order: red, green, blue, white.', 'It’s unplugged again.',
             wrong='<b>only the left one lights:</b> check the wire from OUT to IN. <b>Wrong colors:</b> copy <code>device.example.json</code> to <code>device.local.json</code>, change <code>GRBW</code> to <code>GRB</code> in it, and upload again. <b>Nothing lights:</b> see page <!--help-->.'), stage=10, skip='No flowers? Skip it.')

# ------------------------------------------------------------------ 11
Page(start(11, 'A second program, the bench test, pushes the lights harder than Clover ever does. It shows whether the fuse and the charger can be trusted.', ('laptop', 'cable'))
     + warn('Stay beside it', 'Never leave the bench test running alone, and never leave it on a Clover in use. If anything smells, softens or gets very hot, pull the charger out of the wall.')
     + step('11.1', 'Plug it into the computer. Connect Clover to your home Wi-Fi, with your own network and password. Keep the quotation marks.', more=typed('python3 tools/v2.py monitor', 'wifi set "network" "password"', 'wifi') + 'Write down how strong the signal is, in dBm: __________')
     + step('11.2', 'Leave the monitor with Ctrl and C. Load the bench test.', more=typed('python3 tools/v2.py bench') + 'The lights stay dark. Your settings are kept.')
     + step('11.3', 'Unplug it from the computer. Plug it into the <b>charger that you’ll really use,</b> and open the bench test over Wi-Fi.', more=typed('python3 tools/v2.py bench --wifi', 'status') + 'It shows the voltage and the reason for the last restart. To stop a run at any time, press Enter, or pull the plug.', again=[(f.CHARGER, 'charger')]), stage=11, skip='No flowers? Do only 11.1.')
Page(step('11.4', '<b>Test the fuse.</b> Type both lines, and watch for one minute. Don’t touch the fuse.', more=typed('fuse', 'yes'))
     + check('The lights go out, or sink to a faint glow, within the minute. The console goes on counting.', 'Leave it unplugged for a few minutes. Then <code>cap</code> and <code>yes</code> light them again. Press Enter to stop.', title='Pass',
             wrong='<b>the lights are still bright after the minute: the fuse has failed.</b> Don’t use this build. If the console stops too, the charger gave up before the fuse. That isn’t a pass either.')
     + step('11.5', '<b>Test the charger.</b> This one needs an oscilloscope on <b>E1</b> and <b>E2.</b> A multimeter misses short dips.', more=typed('band 5', 'supply', 'yes') + 'After <code>band 5</code> the console closes. Open it again as in 11.3, then type the rest. It runs for 10 minutes.')
     + check('The voltage never falls below <b>4.75 V.</b>', '<code>status</code> said 5 GHz.', title='Pass', wrong='use a better charger or a shorter cable, and test again.')
     + info('<b>No oscilloscope?</b> A makerspace or a repair café may help. Until this check is done, don’t leave Clover running alone.'), stage=11, skip='No flowers? Skip it.', kind='tight')
Page(step('11.6', 'Put the normal program back. Unplug the charger, connect the computer, and type:', more=typed('python3 tools/v2.py upload', 'python3 tools/v2.py monitor', 'status') + '<b>Without --erase.</b> The first line of the answer begins with Clover 2.')
     + step('11.7', '<b>Dark start.</b> Pull out the computer’s cable. Plug the charger in 20 times, five seconds apart. Watch the lights.')
     + check('No flash, not even a short one.', 'The normal program is back on.', 'The charger is out of the wall.', wrong='check links d, e and f, and the 10 kΩ resistor.')
     + unproven('Nobody has done any of these checks yet. They were only tried on a computer. If yours pass or fail, please report it.'), stage=11, skip='No flowers? Skip it.')

# ------------------------------------------------------------------ 12
ORDER = ['co2', 'light', 'board', 'jewels', 'wires', 'clock', 'air']
rest = lambda *without: [x for x in ORDER if x not in without]
LOW = dict(scale=1.42, window=(4, 26, 5, 172, 82))         # what each picture shows: the lower half, the middle, the top, all
MIDDLE = dict(scale=1.42, window=(0, 72, 5, 172, 82))
HIGH = dict(scale=1.42, window=(0, 104, 5, 172, 82))
ALLOF = dict(height=82)
KEYS = dict(scale=1.2, window=(0, 82, 8, 160, 78))
Page(start(12, 'The board, the sensors and the lights go into the base as one piece, with their wires on.', ('driver', 'pen'))
     + step('12.1', f'Hold the <b>empty</b> base on the wall, where Clover will hang. Mark its two screw holes.', '<div class="middle">' + K.wall_marks().svg(width=50) + '</div>', parts=[f.P_BASE],
            more='One is straight above the other. Take the base away. Page <!--place--> says where Clover may hang. Don’t drill through the base, or near cables and pipes.')
     + step('12.2', 'Lay the base on the table. Lay everything on it, loosely, as here.', S.on_base(new=ORDER, up=38, width=None, height=74), more='Don’t tighten anything yet. The raised word BOOT is towards you.'), stage=12, skip='No housing? Skip it.', kind='tight')
Page(step('12.3', '<b>Extra: clock.</b> Slide the coin cell into its holder, + side in sight. Turn the clock so that the cell faces the base. Drive in two screws.', S.on_base(old=rest('clock'), new=['clock'], screwing=['clock'], **LOW), parts=[f.CELL, (f.M2, f.SCREWS['Clock'])], more='Snug is enough. <b>Lock spare coin cells away from children.</b>')
     + step('12.4', 'Screw down the <b>CO₂ sensor,</b> at the lower left. Put a printed washer under each screw head.', S.on_base(old=rest('co2'), new=['co2'], screwed=['clock'], screwing=['co2'], **LOW),
            parts=[(f.P_WASHER, 2), (f.M2, f.SCREWS['CO₂ sensor'])], more='Its white plug points up, to the board.'), stage=12, kind='tight')
Page(step('12.5', '<b>Extra: air quality sensor,</b> at the lower right. One washer, one screw.', S.on_base(old=rest('air'), new=['air'], screwed=['clock', 'co2'], screwing=['air'], **LOW), parts=[(f.P_WASHER, 1), (f.M2, f.SCREWS['Air quality sensor'])], more='Its wires point up.')
     + step('12.6', '<b>Light sensor,</b> on the left. Two screws, in the holes on its right.', S.on_base(old=rest('light'), new=['light'], screwed=['clock', 'co2', 'air'], screwing=['light'], **MIDDLE), parts=[(f.M2, f.SCREWS['Light sensor'])],
            more='The sensor looks to the left, out of the arch. The cable is in the upper socket.'), stage=12, kind='tight')
Page(step('12.7', '<b>Perfboard.</b> Four screws, one in each corner.', S.on_base(old=rest('board'), new=['board'], screwed=['clock', 'co2', 'air', 'light'], screwing=['board'], **MIDDLE), parts=[(f.M2, f.SCREWS['Perfboard'])],
          more='The XIAO’s jack points down. If a screw won’t go through the board, widen that hole with a 2.5 mm drill, away from the base.')
     + step('12.8', '<b>Jewels.</b> Two screws each.', S.on_base(old=rest('jewels'), new=['jewels'], screwed=['clock', 'co2', 'air', 'light', 'board'], screwing=['jewels'], **HIGH), parts=[(f.M2, f.SCREWS['Jewels'])],
            more='The one with the wires from the board is on the left. Lead the wires between the two <b>just above</b> the round hole for the wall screw.'), stage=12, kind='tight')
SCREWED = ['clock', 'co2', 'air', 'light', 'board', 'jewels']
Page(step('12.9', '<b>Antenna.</b> Lead its thin cable straight up, through the two slotted guides. Stick it to the raised pad at the top.', S.on_base(old=ORDER, screwed=SCREWED, more_new=antenna(), width=None, **ALLOF),
          more='The cable is only just long enough: 78 mm for a way of 76 mm. Try it before you peel off the paper. The writing is upright.')
     + step('12.10', '<b>Wires.</b> Fold them flat over the right half of the board.', S.on_base(old=rest('wires'), new=['wires'], screwed=SCREWED, more_old=antenna(), **MIDDLE),
            more='Curl the lights’ wires round the left Jewel, lower than its lights. <b>No wire may touch the yellow fuse,</b> at the left of the board.'), stage=12, kind='tight')
stuck = antenna() + S.foam('slots', 'light', 'rings')
Page(step('12.11', '<b>Black foam.</b> Close the two slots where wires pass through the panel. Cover the light sensor on every side but the left. Cover the wires at the Jewels.', S.on_base(old=ORDER, screwed=SCREWED, more_old=antenna(), more_new=S.foam('slots', 'light', 'rings'), width=None, **ALLOF),
          parts=[(f.FOAM, 'a little')], more='It keeps warm air away from the sensors below, and the flowers’ light away from the light sensor.')
     + step('12.12', '<b>Boot key,</b> over the wires. Two screws at its top end.', S.on_base(old=ORDER, screwed=SCREWED, more_old=stuck, more_new=S.key(12), screwing=['key'], screw_up=26, **KEYS), parts=[f.P_KEY, (f.M2, f.SCREWS['Boot key'])],
            more='Push its lower end. You should feel the XIAO’s button click, and the key should spring back.'), stage=12, kind='tight')
Page(step('12.13', '<b>Test everything now,</b> while you can reach it. Plug the cable of the computer into the XIAO from below, and open the monitor.', more=typed('i2c scan', 'sensors', 'lights test', 'lights off', 'wifi'))
     + f'<div class="row"><div style="width:56mm">{S.done_pic()}</div><div class="grow">' + check('Every sensor answers.', 'Both flowers show all colors.', 'Press the Boot key once: both flowers light for 5 seconds.', 'The Wi-Fi signal is about as strong as in 11.1.', 'Everything lies flat, and no wire is under a screw.', 'It’s unplugged again.',
             wrong='loosen the last part that you screwed down, and look for a pinched wire or a plug that isn’t fully in.') + '</div></div>'
     + info('<b>Weaker Wi-Fi than on the bench?</b> Look at the antenna’s small plug, and at whether its cable lies along the lights’ wires. A number closer to zero is stronger: −50 dBm is better than −70 dBm.')
     + unproven('Whether everything fits and stays put. The models have room for every part, and nobody has pushed real wires into the real plastic. The fuse has 2.6 mm of air around it. Whether that is enough when it gets hot isn’t measured.'), stage=12)

# ------------------------------------------------------------------ 13
Page(start(13, 'You close the housing on the table, and see how warm it gets. Then it comes apart again for the wall. <b>No flowers?</b> Skip 13.3 and 13.6.', ('driver', 'laptop', 'cable', 'probe'))
     + step('13.1', 'Turn the <b>arch</b> over. Drop a petal <b>mask</b> into each ring, with its small nick pointing down.', S.arch_inside('masks'), parts=[f.P_ARCH, (f.P_MASK, 2)]), stage=13, skip='No housing? Skip it.')
Page(step('13.2', 'Squeeze a <b>liner ring</b> and push it in behind each mask, with its slit pointing down. It springs open and holds the mask.', S.arch_inside('liners'), parts=[(f.P_LINER, 2)])
     + step('13.3', 'Load the bench test again, while you can still reach the jack.', more=typed('python3 tools/v2.py bench') + 'Then pull out the computer’s cable. Push in the charger’s, from below, and lay it in its groove. The charger isn’t in the wall yet.'), stage=13)
Page(step('13.4', 'Hook the <b>arch</b> over the top of the base, press it flat, and slide it up until it <b>clicks.</b>', S.close_arch(), more='If a light press isn’t enough, don’t force it. A ring is lying on a wire.')
     + step('13.5', f'Turn a screw {no(f.M2)} into the hole in the <b>planter’s</b> floor until it holds itself. Slide the planter up, and tighten the screw from below.', S.close_planter(), parts=[f.P_PLANTER, (f.M2, 1)], more='This screw locks both parts. The planter doesn’t click.'), stage=13, kind='tight')
Page(step('13.6', 'Stand it up. Plug in the charger, open the bench test over Wi-Fi, and start the hour.', more=typed('python3 tools/v2.py bench --wifi', 'cap', 'yes') + 'Tape the thermometer’s probe where the outside feels warmest. Stay near it. Keep the computer awake.')
     + check('After an hour the outside is at <b>45 °C or less,</b> and doesn’t get any warmer.', 'Nothing smells, softens or changes shape.', title='Pass', wrong='<b>at 50 °C, or with any smell, unplug it at once.</b> Don’t use it, and report it.')
     + step('13.7', 'Unplug it. Loosen the screw below until the planter slides down. Pull the arch 2 mm down, and then towards you.', S.open_pic(), more='The screw stays in the planter.'), stage=13, kind='tight')
Page(step('13.8', 'Connect the computer. Put the normal program back, and forget your Wi-Fi.', more=typed('python3 tools/v2.py upload', 'python3 tools/v2.py monitor', 'status', 'wifi forget') + 'Clover forgets only the network. On the wall it then starts its own setup Wi-Fi by itself, and you choose the network on your phone.')
     + check('<code>status</code> begins with <b>Clover 2.</b>', 'The coin cell is in, if you have the clock.', 'It’s unplugged.', wrong='upload again, without --erase.')
     + warn('Before it goes on the wall', 'Look back at the checks of stages 11 and 13. If one is still open, Clover may hang there, and must not run while nobody is awake in the home.'), stage=13)

# ------------------------------------------------------------------ 14
Page(start(14, 'Two screws hold the base. Everything stays unplugged from the wall until the last step.', ('drill', 'driver', 'cutters'))
     + step('14.1', 'Drill at your two marks and put in the <b>anchors.</b> With a wooden stud behind a mark, you need no anchor there.', S.anchors(), more='Follow the pack for the size of the drill. Check for cables and pipes first.', parts=[(f.WALL_SCREW, 2)])
     + step('14.2', 'Push the <b>cable tie</b> through the hole beside the cable’s groove, teeth towards you, until its tip comes out on the other side.', S.tie_pic(), parts=[f.TIE], more='Don’t close it yet. If the tip of a small screw stands out at the back of the base, file it flat.'), stage=14, skip='No housing? Skip it.', kind='tight')
Page(step('14.3', 'Screw the <b>base</b> to the wall with the two screws.', S.wall_screws(), more='The lower one sits where the plug goes, so do this before the cable. Hold the antenna’s cable aside at the upper one. Use a hand screwdriver for the last turns.')
     + step('14.4', 'Push the <b>cable</b> up into the XIAO, lay it in its groove, and close the tie. Cut off the tie’s end.', S.on_wall(['wall', 'base'], ['cable', 'tie'], height=86), more='Pull gently: the plug must not move. The charger isn’t in the wall socket yet.'), stage=14, kind='tight')
Page(step('14.5', 'Hook the <b>arch</b> over the top of the base, press it flat, and slide it up until it <b>clicks.</b>', S.wall_arch())
     + step('14.6', 'Hold the <b>planter</b> just below its place, press it flat and slide it up. Keep a hand under it, and tighten its screw from below.', S.wall_planter(), more='Stop when it’s snug. <b>It keeps the coin cell away from children.</b> Check it now and then.'), stage=14, kind='tight')
Page(step('14.7', 'Lay the cable in its <b>cord cover,</b> all the way down to the socket. Plug the charger into the wall.', '<div class="middle">' + K.cot_room().svg() + '</div>', parts=[f.COVER], more='Any cable that a child can reach has to be covered.')
     + check('Clover and its whole cable are at least <b>1 m (3 ft)</b> from the crib.', 'The arch and the planter don’t move when you push them lightly.', 'The planter’s screw is tight.',
             wrong='take it down and choose another place, or open it and look for a wire under a ring.')
     + info('<b>To open Clover later:</b> pull the charger out of the wall. Loosen the screw below, slide the planter down, and pull the arch down and off.')
     + unproven('How strong the wall screws, the tongues of the arch and the cable tie are. Nobody has pulled on them. Hang it where it can’t fall on anyone.'), stage=14)
