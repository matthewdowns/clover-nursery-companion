"""The build, stage by stage: from the XIAO on the table to Clover on the wall."""
import re

import boards as B
import facts as f
from kit import LAMPS, Page, check, info, link_lines, md, no, rows, start, step, tick, ticks, typed, unproven, warn, window, wire_lines
from lines import NEW, OLD, TABLE, draw
from models import antenna, box, styled, xiao
import models as M
import scenes as S
import sketches as K
import things
import versions as V

at, pair, wiring = f.where, f.pair, f.wiring
BY_STAGE = {n: [i for i, (_, s) in enumerate(wiring.LINKS) if s == n] for n in (1, 2)}
W_BY = {n: [i for i, w in enumerate(wiring.WIRES) if w[2] == n] for n in (1, 2)}


def length(*numbers):
    """How much wire a step takes."""
    return f'{sum(f.wires()[n][4] for n in numbers)} mm'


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
                ('<b>Node</b> 24 or newer', '<a href="https://nodejs.org">nodejs.org</a>', 'Builds the app for your phones. Take the version that the page offers first.'),
                ('<b>Arduino IDE</b> 2', '<a href="https://www.arduino.cc/en/software">arduino.cc/en/software</a>', 'Loads programs onto the XIAO. The smaller Arduino CLI will do too.')], 'small'))
     + step('1.3', 'Download the project, and unpack the file.',
            more='<a href="https://github.com/matthewdowns/clover-nursery-companion/archive/refs/heads/v2.zip">github.com/matthewdowns/clover-nursery-companion/archive/refs/heads/v2.zip</a>'), stage=1, kind='tight')

Page(step('1.4', 'Open a <b>terminal</b> in the unpacked folder. That’s a window where you type commands.')
     + rows(None, [
         ('<b>Windows</b>', 'Open the folder until you see <b>docs, firmware</b> and <b>tools</b> in it. Right-click an empty place, and choose <b>Open in Terminal.</b>'),
         ('<b>Mac</b>', 'Right-click the folder that has <b>docs, firmware</b> and <b>tools</b> in it. Choose <b>Services,</b> then <b>New Terminal at Folder.</b>'),
         ('<b>Linux, or not there?</b>', 'Open the program Terminal. Type <code>cd</code> and a space, drag the folder into the window, and press Enter.')], 'small')
     + step('1.5', 'Check the programs. Type each marked line, and press Enter after it.')
     + '<div class="row two">'
     + '<div class="grow"><h3>Mac</h3>' + window('Terminal', '% {python3 --version}', 'Python 3.14.2', '% {node --version}', 'v24.11.1', '% ') + '</div>'
     + '<div class="grow"><h3>Windows</h3>' + window('Windows PowerShell', r'PS C:\...\> {py --version}', 'Python 3.14.2', r'PS C:\...\> {node --version}', 'v24.11.1', r'PS C:\...\> ', dark=True) + '</div></div>'
     + '<p><b>This is right:</b> a number after each command. Python has to be 3.10 or higher, and Node v24 or higher. The windows are drawn, so yours look a little different. The words before % or &gt; are already there: don’t type them.</p>'
     + '<h3>If it says something else</h3>'
     + rows(('In the window', 'Do this'), [
         ('<code>command not found</code>, or <code>is not recognized</code>', 'The program isn’t installed, or the window was open before you installed it. Install it as in 1.2, close the terminal, and open a new one.'),
         ('Node v22 or lower', 'It’s too old. Install the newer one as in 1.2, over it, and open a new terminal.'),
         ('Python 3.9 or lower, or an offer to install developer tools', 'That’s a Mac without its own Python. Cancel the offer, install Python as in 1.2, and open a new terminal.'),
         ('The Microsoft Store opens', 'Type <code>py</code> in place of <code>python3</code>. On Windows, do so everywhere in this guide.'),
         ('<code>can’t open file</code> and <code>No such file or directory</code>, later on', 'The terminal is in another folder. Close it and start again at 1.4.')], 'small'), stage=1, kind='tight')
Page(step('1.6', 'Tell Clover that it has no lights.', more='In the project’s folder, copy <code>device.example.json</code> and name the copy <code>device.local.json</code>. Open the copy in a text editor. Change the line that begins with <code>"plates"</code> to <code>"plates": [],</code> and save it.', need='dark')
     + step('1.7', 'Connect the XIAO to the computer with the <b>data cable.</b> Type these lines, one at a time. Press Enter after each, and wait until it’s done.',
            more=typed('python3 tools/v2.py setup', 'python3 tools/v2.py upload --erase') + 'On Windows type <code>py</code> in place of <code>python3</code>. The first line downloads the tools for the XIAO, so it can take a while.')
     + '<p><b>This is right.</b> The first command ends with the first line, and the second one with the other two:</p>' + typed('ESP32 core installed.', '', 'Storing the update key on the board.', 'Update key stored. Updates over Wi-Fi now work with this computer\'s key.', sees=True)
     + rows(('If it says', 'Do this'), [
         ('<code>Install arduino-cli</code>', 'The Arduino IDE is missing. Install it as in 1.2, and open a new terminal.'),
         ('<code>First the app has to be built</code>', 'Node is missing or too old. Install it as in 1.2, and open a new terminal.'),
         ('<code>No XIAO ESP32-C5 found</code>', 'Use another cable: many can only charge. Then try the other jack of the computer.'),
         ('Anything else', 'Type the same line again, <b>with --erase:</b> nothing is stored yet. If it fails again, do the Rescue on page <!--rescue-->.')], 'small')
     + warn('Type --erase only until this step has worked once', 'It clears what a new XIAO comes with. Later it would also erase all that Clover has logged, its settings and its Wi-Fi. To load the program again, type <code>python3 tools/v2.py upload</code>'), stage=1, kind='tight')
Page(step('1.8', 'Print Clover’s <b>setup card.</b> Don’t type this. In the project’s folder, open the folder <b>build,</b> double-click the file <b>hotspot-card.html,</b> and print it.', more='You need it in stage 15.')
     + step('1.9', 'Ask Clover how it is. Type the first line, and wait until it says <code>Console on</code>. Then type <code>status</code> and press Enter.',
            more=typed('python3 tools/v2.py monitor', 'status') + 'The first line of its answer begins with <b>Clover 2.</b> To leave the monitor, press <b>Ctrl</b> and <b>C</b> together.')
     + '<p>The answer looks like this. The numbers will differ:</p>' + typed('Clover 2.0.0-dev (core milestone 7: records and web)', 'Up 0 d 00:00:41, last reset: power on', 'Memory: heap 300 KB free, PSRAM 8192 KB free', 'Wi-Fi: idle, no home network saved', '...', 'Parts: STCC4 absent, SGP41 absent, VEML7700 absent, ...', '...', sees=True)
     + info('<b>The line that begins with Parts</b> says <code>absent</code> or <code>faulty</code> beside each sensor. That’s right: none is connected yet.')
     + check('<code>status</code> gives an answer.', 'You have the setup card.', 'The XIAO is unplugged.', wrong='use another cable first. Many cables can only charge. Then see page <!--help-->, “The computer doesn’t see the XIAO.”')
     + info('<b>Only want the board alone?</b> You’re done building. Go to stage 15.'), stage=1)

# ------------------------------------------------------------------ 2
Page(start(2, 'The housing has seven kinds of printed part. A library, a makerspace or a printing service can print them too: give them the files, this page and the next.', ('printer', 'driver'))
     + step('2.1', 'Print the <b>fit test</b> first: the file <code>Fit-test.3mf</code> in the folder <code>hardware/v2</code>', '<div class="middle">' + S.fit_scene() + '</div>',
            more='Open the file with the program of your printer, called a slicer. Print it in <b>PETG,</b> with the settings on the next page. It takes 11 g, and shows whether the real parts will fit.')
     + '<h3>Try all three</h3>'
     + ticks('<b>The two corners.</b> Turn one over, press it down a little low, and slide it up. It goes in by hand and doesn’t rattle.',
             f'<b>The screw holes</b> are marked 15, 17 and 19. Each number is there twice, standing up and lying down. Drive a small screw {no(f.M2)} into all six. <b>17</b> should bite well and not split.',
             '<b>The windows</b> are marked 4, 6, 8 and 10. Hold them over your phone’s light. <b>6</b> should glow evenly.')
     + info('<b>If another number fits better,</b> page <!--fit--> says what to change before you print the rest. If the corners are only a little tight, sand the slope inside.'), stage=2)

assert (M.e.FIT, M.e.WINDOW, M.e.M2_HOLE) == (.25, .6, 1.7)
FIT_HELP = (rows(None, [
    ('<b>Screw holes:</b> 19 or 15 is better', 'In the slicer, set <b>X-Y hole compensation</b> to 0.1 for 19, or to −0.1 for 15. In other slicers it may be called hole expansion.'),
    ('<b>Corner</b> or <b>window</b>', 'Open <code>hardware/v2/enclosure.py</code> in a text editor. Corner too tight: change <code>FIT = 0.25</code> to 0.35. Window 8 is better: change <code>WINDOW = 0.6</code> to 0.8. Save it. Open a terminal in the folder <code>hardware/v2</code>, and type the three lines. They write all files again.')], 'small')
    + typed('python3 -m venv .venv', '.venv/bin/python -m pip install -r requirements.txt', '.venv/bin/python enclosure.py')
    + '<p class="small">It takes Python 3.11 or newer. On Windows type <code>py</code> in place of <code>python3</code>, and <code>.venv\\Scripts\\python</code> in place of <code>.venv/bin/python</code>.</p>')
files = f.table(f.HOUSING, '## Print')
Page(step('2.2', 'Print the real parts.', more=rows(('File', 'Parts in it', 'Plastic', 'On the plate'), [tuple(md(c) for c in r) for r in files[1:]], 'small'),
          parts=[(f.FILAMENT, 'about 100 g')])
     + '<h3>Settings for all files</h3>'
     + rows(None, [('Nozzle', '0.4 mm'), ('Layers', '0.2 mm, the first one too'), ('Walls', '3'), ('Infill', '15 %'), ('Supports', '<b>Off.</b> Keep the parts turned as they are in the file.')])
     + info('<b>The arch file asks for two filaments.</b> With white alone, print <code>stl/arch-plain.stl</code> in its place. Then Clover is all white, and its stems don’t stand out as on the cover.')
     + '<h2>The filament</h2>' + ticks('<b>PETG for every part, not PLA.</b> PLA softens at about 60 °C, and the arch closes over a fuse that can get hotter than 100 °C. One roll of white PETG prints everything.',
             'The arch needs a <b>light, plain</b> filament. Dark or glitter filament hides the flowers. The masks and liners have to be white.',
             'On a smooth plate, rub glue stick on it first. PETG can stick so hard that it tears the plate.'), stage=2, kind='tight')
Page('<h2>What you should have now</h2>' + '<div class="cards mini" style="grid-template-columns:repeat(7,1fr)">' + ''.join(f'<div class="card"><div class="middle art">{things.icon(n, 22, 18)}</div><div class="line">{no(n)}<b>{q} ×</b></div><h3>{word}</h3></div>' for n, (word, q) in f.PRINTED.items()) + '</div>'
     + unproven('Nobody has printed these files. The time is an estimate by a slicing program: about 13 hours for everything on an older printer, and about 4 on a fast new one.')
     + check('You have 1 base, 1 Boot key, 3 washers, 1 arch, 1 planter, 2 liner rings and 2 petal masks.', 'The arch’s corner of the fit test slides onto the base’s corner.', wrong='change the size as below, and print the fit test again.')
     + '<h3>To change a size</h3>' + FIT_HELP,
     stage=2, kind='tight')

# ------------------------------------------------------------------ 3
corner = B.Map(120, back=True)
for say, spot, size in (('A', 'B14', 5), ('T', 'S14', 5), ('14', 'J14', 5), ('1', 'J1', 5)):
    x, y = corner.of(spot)
    corner.text(x, y + (5.4 if say == '1' else -1.8), say, size, colour=K.ACCENT)
CORNERS = step('3.3', f'Try a small screw {no(f.M2)} in all four <b>corner holes.</b> It has to go through without force.', K.corner_holes(), more='Too tight? Widen the hole with a <b>2.5 mm drill bit</b> now, slowly, with the board flat on a piece of wood. Later, with parts on it, you can’t drill any more. Wipe off the dust. <b>No housing planned, now or later?</b> Then leave the holes as they are.')
Page(start(3, 'You mark the board so that you always know which hole is which.', ('pen', 'driver'))
     + step('3.1', 'Turn the board so that its printed letter <b>A</b> is at the <b>top left.</b> This side is the <b>front.</b>', B.front(140), parts=[f.BOARD],
            more='Row 14 is at the top. Does the other side pass this test too? The holes are in the same places on both, so choose either one.'), stage=3)
Page(step('3.2', 'Turn it over like a page. Write <b>A, 14, T</b> and <b>1</b> on the back with the pen, as here.', corner.svg(),
            more='A is on the <b>right</b> now. Write on the bare edge, not on the metal rings. Ignore the letters that are printed there.')
     + CORNERS, stage=3)

ALL = ['headers', '100k', '47k', '10k', '330', '74AHCT14', '100 nF, small', '100 nF', '100 uF', 'Fuse']
Page(step('3.4', 'Compare the front with this picture. Every part has its place.', B.front(112, new=['XIAO' if x == 'headers' else x for x in ALL]),
          more='You can push the parts in to try them. Don’t solder yet.')
     + rows(('', 'Part', 'Holes'), [
         (no(f.XIAO), 'The two black strips, for the XIAO', 'E1 to E7, and K1 to K7'),
         (no(f.R100K), 'Resistor 100 kΩ', to('100k')), (no(f.R47K), 'Resistor 47 kΩ', to('47k')), (no(f.R10K), 'Resistor 10 kΩ' + LAMPS, to('10k')), (no(f.R330), 'Resistor 330 Ω' + LAMPS, to('330')),
         (no(f.CHIP), '74AHCT14 chip, notch to the left' + LAMPS, f'{at("74AHCT14", "1")} to {at("74AHCT14", "7")}, and {at("74AHCT14", "14")} to {at("74AHCT14", "8")}'),
         (no(f.C100N), 'Two capacitors 100 nF', f'{to("100 nF, small")}, and {to("100 nF")}. The second is' + LAMPS),
         (no(f.C100U), 'Capacitor 100 µF' + LAMPS, f'long leg <b>{at("100 uF", "long leg, +")}</b>, stripe <b>{at("100 uF", "striped side, -")}</b>'), (no(f.FUSE), 'Fuse' + LAMPS, to('Fuse'))], 'small')
     + check('A is at the top left on the front, and at the right on the back.', 'The chip has <b>AHCT</b> in its name. A chip that says only HC doesn’t do the job.'), stage=3, kind='tight')

# ------------------------------------------------------------------ 4
Page(start(4, 'Low parts go first. Each goes in from the front, and is soldered on the back.', ('iron', 'solder', 'cutters', 'goggles', 'meter'))
     + step('4.1', 'Push the <b>long</b> ends of the two black strips into <b>E1 to E7</b> and <b>K1 to K7.</b>', S.board([], ['headers'], width=76),
            more='The black plastic stays on the front. The strips are called headers.')
     + step('4.2', 'Rest the XIAO on top to hold them straight. Turn it all over, and solder the 14 pins on the <b>back.</b>', S.board(['headers'], ['XIAO'], width=76),
            more='Tape the XIAO down first. Solder one pin of each strip, and look: do both stand straight? Then solder the others. Don’t solder the XIAO itself yet. Its antenna stays on: the pictures leave it out.'), stage=4, kind='tight')

Page(step('4.3', 'Lift the <b>XIAO</b> off again, and put it away until stage 8.', S.lift_xiao(),
          more='If it won’t come off, look for solder on its side of the pins.')
     + step('4.4', f'Bend the legs of a <b>100 kΩ</b> resistor, and push it into {to("100k")}. Solder both legs on the back, and cut them short.', S.board(['headers'], ['100k'], width=104), B.front(66, new=['100k'], done=['XIAO'], crop=(9, 17, 1, 7)),
            parts=[f.R100K], more='Measure it first: set the meter to Ω. Resistors have no direction. <b>Keep the cut legs</b> of all the resistors.'), stage=4)
Page(step('4.5', f'<b>47 kΩ</b> goes into {to("47k")}.', S.board(['headers', '100k'], ['47k'], width=104), B.front(66, new=['47k'], done=['XIAO', '100k'], crop=(9, 17, 1, 7)), parts=[f.R47K], more='It’s right above the first one. Don’t swap the two.')
     + step('4.6', f'<b>10 kΩ</b> goes into {to("10k")}.', S.board(['headers', '100k', '47k'], ['10k'], width=104), B.front(66, new=['10k'], done=['XIAO'], crop=(0, 6, 6, 12)), need='flowers', parts=[f.R10K]), stage=4)
chip_done = ['headers', '100k', '47k', '10k', '330']
Page(step('4.7', f'<b>330 Ω</b> goes into {to("330")}. If yours says 470 Ω, that’s fine.', S.board(['headers', '100k', '47k', '10k'], ['330'], width=104), B.front(66, new=['330'], done=['XIAO', '10k'], crop=(5, 13, 6, 12)), need='flowers', parts=[f.R330])
     + step('4.8', f'Push the <b>chip</b> into {at("74AHCT14", "1")} to {at("74AHCT14", "8")}. Its <b>notch</b> points left, to column A.', S.board(chip_done, ['74AHCT14'], width=104), B.front(72, new=['74AHCT14'], done=['10k', '330'], crop=(0, 11, 8, 14)), need='flowers', parts=[f.CHIP],
            more='Leg 1 goes into E10. If the legs stand too wide, press each row against the table until it’s straight. Then solder all 14 legs.'), stage=4)
Page(step('4.9', f'Push a <b>100 nF capacitor</b> into {to("100 nF, small")}.', S.board(chip_done + ['74AHCT14'], ['100 nF, small'], width=104), B.front(68, new=['100 nF, small'], done=['XIAO', '100k', '47k'], crop=(9, 17, 1, 7)), parts=[f.C100N],
          more='Spread its legs to reach. Either leg can go into either hole.')
     + step('4.10', f'Push the other one into {to("100 nF")}.', S.board(chip_done + ['74AHCT14', '100 nF, small'], ['100 nF'], width=104), B.front(68, new=['100 nF'], done=['74AHCT14'], crop=(0, 7, 8, 14)), need='flowers', parts=[f.C100N]), stage=4)
late = chip_done + ['74AHCT14', '100 nF, small', '100 nF']
plus, minus = at('100 uF', 'long leg, +'), at('100 uF', 'striped side, -')
Page(step('4.11', f'<b>100 µF capacitor:</b> the <b>long leg</b> goes into <b>{plus}</b>, and the side with the <b>stripe</b> into <b>{minus}.</b>', S.board(late, ['100 uF'], width=104), B.front(68, new=['100 uF'], done=['74AHCT14'], crop=(9, 17, 5, 14)), need='flowers', parts=[f.C100U],
          more='Lay it down on the board, towards the bottom edge, and then solder it.')
     + warn('The wrong way round, it can burst', f'Look twice: the stripe is over {minus}.')
     + K.cap_ways(plus, minus), stage=4)
Page(step('4.12', f'Push the yellow <b>fuse</b> into {to("Fuse")}. Bend it so that it lies flat, pointing up the board.', S.board(late + ['100 uF'], ['Fuse'], width=72), B.front(46, new=['Fuse'], done=['XIAO', '10k'], crop=(0, 7, 1, 10)), need='flowers', parts=[f.FUSE],
            more='Bend the legs first. Put a strip of thin card under the fuse while you solder, and pull it out: that leaves a gap of half a millimeter. The fuse gets hot when it works, so nothing may touch it.')
     + step('4.13', 'Turn the board over. Cut every leg to <b>2 mm or less.</b>', '<div class="middle">' + S.board_back(ALL) + '</div>', more='Wear eye protection. Hold each leg while you cut it.')
     + check('Every leg on the back is a small shiny cone.', f'With flowers: the chip’s notch points left on the front, and the capacitor’s stripe is over {minus}.', 'No solder is on the four corner holes, or on the silver pads at the left and right edge.',
             V.both('You kept the cut legs of the resistors: {}.', V.legs_of), wrong='heat the joint again, and add solder or take it off, as on page <!--joint-->.'), stage=4, kind='tight')


# ------------------------------------------------------------------ 5 and 6
def way(words):
    return f'<p>{words}</p>'


Page(start(5, 'Orange carries 5 V to the lights. Black is ground. All of them lie on the <b>back.</b>', ('iron', 'solder', 'tweezers', 'cutters', 'strippers', 'meter'))
     + step('5.1', 'Solder links <b>a</b> and <b>b.</b>', need='flowers', links=BY_STAGE[1], more='A link is a cut-off resistor leg. It lies flat on the back. Hold it with <b>tweezers.</b> The legs that you kept are enough for all the links.')
     + B.back(146, links=BY_STAGE[1]).svg() + link_lines(BY_STAGE[1])
     + info('<b>How to test a link or a wire:</b> set the meter to beep, and hold its tips on the two <b>legs,</b> not on the wire. When it beeps, tick the line.'), stage=5, kind='tight')
Page(step('5.2', 'Solder the orange wires, <b>1 to 4.</b>', more=f'Lay each one as in the picture. {at("Lights", "5 V")} holds no part yet: lay wire 3 on it and fill the hole with solder.', wires=[0, 1, 2, 3], parts=[(f.ORANGE, length(0, 1, 2, 3))])
     + B.back(160, wires=[0, 1, 2, 3], done_links=[0, 1]).svg() + wire_lines([0, 1, 2, 3])
     + info('<b>The wires are about 15 mm too long,</b> for stripping and for mistakes. Solder one end, lay the wire flat along its way, and cut it where it ends. Two wires may cross. Never lay three on top of each other: the housing has 3 mm of room behind the board.'), stage=5, kind='tight')
Page(step('5.3', 'Solder the first black wires, <b>5 to 8.</b>', more=f'{at("Lights", "GND")} holds no part yet. Fill it with solder, as you did with {at("Lights", "5 V")}.', wires=[4, 5, 6, 7], need='flowers', again=[(f.BLACK, length(4, 5, 6, 7))])
     + B.back(168, wires=[4, 5, 6, 7], done_links=[0, 1], done_wires=[0, 1, 2, 3]).svg() + wire_lines([4, 5, 6, 7]), stage=5)
Page(step('5.4', 'Solder the other black wires, <b>9 to 12.</b>', more=f'{at("CO₂", "GND")} holds no part yet. Fill it with solder too.', wires=[8, 9, 10, 11], parts=[(f.BLACK, length(8, 9, 10, 11))])
     + B.back(136, wires=[8, 9, 10, 11], done_links=[0, 1], done_wires=list(range(8))).svg() + wire_lines([8, 9, 10, 11])
     + check(V.both('You ticked the links so far: {}.', lambda v: len([n for n in V.links_of(v) if n in BY_STAGE[1]])), V.both('You ticked the wires so far: {}.', lambda v: len([n for n in V.wires_of(v) if n < 12])), 'Each wire beeps between its two legs. If not, solder that end again.', 'No wire lies across a corner hole.'), stage=5, kind='tight')
first, last = BY_STAGE[2][:6], BY_STAGE[2][6:]
before = dict(done_links=[0, 1], done_wires=list(range(12)))
Page(start(6, 'These carry the signals to the lights, and the four sensor places.', ('iron', 'solder', 'tweezers', 'cutters', 'strippers', 'meter'))
     + step('6.1', 'Solder links <b>c to h.</b>', links=first, more='Most of these joints are neighbors: a leg of 5 mm is enough, or a drop of solder that joins two rings on purpose. Use <b>tweezers.</b>')
     + f'<div class="row mid"><div>{B.back(74, links=first, crop=(3, 12, 1, 14), **before).svg()}</div><div class="grow narrow">{link_lines(first)}</div></div>', stage=6, kind='tight')
rowed = [f.wiring.LINKS[n][0].split() for n in last]
assert [sorted(one) for one in rowed] == [[f'{c}{r}' for c in 'QRST'] for r in (4, 5, 6, 7)]
Page(step('6.2', 'Solder links <b>i to l,</b> one at a time. Each joins four holes in a row.', links=last, more='The rows are only 2.5 mm apart, and must not touch. <b>After each link, do its check in 6.3, on the next page.</b>')
     + '<div class="row three">' + ''.join(f'<div class="grow">{d.svg()}<p><b>{word}</b> {rest_}</p></div>' for d, word, rest_ in zip(K.row_steps(), ('Hold it.', 'Fix one end.', 'Fill the others.'), (
         'Cut a leg to about 9 mm. Lay it over the four holes with <b>tweezers,</b> and tape one end to the board.', 'Heat the leg and the ring at the free end. Feed solder until the hole is full.',
         'Let it cool. Take the tape off, and fill the next hole, then the next. Keep the tip on the leg.'))) + '</div>'
     + B.back(125, links=last, done_links=[0, 1, *first], done_wires=list(range(12))).svg() + link_lines(last)
     + '<p><b>Q7 holds the end of wire 12 already.</b> Melt that solder and press the leg into it.</p>', stage=6, kind='tight')
apart = [(a[0], b[0]) for a, b in zip(rowed, rowed[1:])]
Page(step('6.3', 'Check each row <b>right after you solder it,</b> before the next one. Set the meter to beep.', more='One check covers a whole row, because its four holes are joined.')
     + rows(('', 'After link', 'These beep', 'These must not beep'), [
         (tick(), f'<span class="id link">{f.wiring.letter(n)}</span>', f'<span class="hole">{run[0]}</span> with <span class="hole">{run[-1]}</span>',
          f'<span class="hole">{apart[k - 1][0]}</span> with <span class="hole">{apart[k - 1][1]}</span>' if k else 'There’s no second row yet') for k, (n, run) in enumerate(zip(last, rowed))], 'wires')
     + '<h2>If two rows beep, look for a bridge</h2>'
     + '<div class="row three">' + ''.join(f'<div class="grow">{K.good(d, 53, 5, 3.4).svg() if k == 2 else K.bad(d, 53, 5, 3.4).svg() if k == 0 else d.svg()}<p>{words}</p></div>' for k, (d, words) in enumerate((
         (K.four_rows(bridge=True), '<b>A bridge.</b> Solder joins row 5 and row 6. It can be as thin as a hair, so use a lamp.'),
         (K.four_rows(wick=True), '<b>Remove it.</b> Lay solder wick on the bridge and press the hot iron on the wick for two seconds. Lift both off together.'),
         (K.four_rows(), '<b>Good.</b> You see the board between the rows. Check with the meter again.')))) + '</div>'
     + info('<b>No wick?</b> Clean the iron’s tip. Heat the bridge, and pull the tip along between the two rows. The solder follows the tip.', '<b>The hole lost its solder?</b> Fill it again. A wire goes into it later.', '<b>It keeps happening?</b> Use less solder, and let the board cool for a minute after each row.'), stage=6)
Page(step('6.4', 'Solder the last four wires, <b>13 to 16.</b>', wires=[12, 13, 14, 15], more=f'Two blue ones lie side by side. Finish one before you start the other. {at("Lights", "data")} is the last empty hole: fill it with solder.', parts=[(f.WHITE, length(12)), (f.BLUE, length(13, 14, 15))])
     + B.back(130, wires=[12, 13, 14, 15], done_links=list(range(12)), done_wires=list(range(12))).svg() + wire_lines([12, 13, 14, 15])
     + check(V.both('You ticked all the links: {}.', lambda v: len(V.links_of(v))), V.both('You ticked all the wires: {}.', lambda v: len(V.wires_of(v))), 'No bare end is longer than 2 mm. No joint is higher than 2 mm, and no crossing higher than 3 mm.'), stage=6, kind='tight')

# ------------------------------------------------------------------ 7
probe = B.Map(143, back=True)
for run, _ in wiring.BRIDGES:
    for one in run.split():
        for h in one.split('-'):
            probe.pad(h)
silent = [(tick(), ', '.join(f'<b>{p.replace("-", " and ")}</b>' for p in run.split()), md(harm) + (LAMPS if all(V.for_lamps(*p.split('-')) for p in run.split()) else '')) for run, harm in wiring.BRIDGES]
BEEP = [re.findall(r'\| (.*?) \| (.*?) \|', line)[0] for line in f.wiring.tables(f.USED, f.ROUTES)['beeps'][2:]]


def beeps(a, b):
    """The holes that beep with a, and which of them only the flowers have."""
    found = [h for h in re.findall(f.HOLES, b)]
    lamp = [h for h in found if V.for_lamps(h)]
    if V.for_lamps(a) or len(lamp) == len(found):
        return b + LAMPS
    every = b.split(', ')
    return ', '.join(one for one in every if one not in lamp) + (f' ({", ".join(one for one in every if one in lamp)})' if lamp else '')


def plus_on(spot):
    """Which tip goes where, so that a part with a direction can't spoil a reading."""
    a, b, *_ = re.findall(f.HOLES, spot)
    return f'red on <b>{a},</b> black on <b>{b}</b>' + (LAMPS if V.lamp_reading(a, b) else '')


OHM = [(plus_on(f.plain(r[0])), *(md(c) for c in r[1:])) for r in f.rows_after('| Between')]
ohms_of = lambda v: sum(1 for r in f.rows_after('| Between') if 'flowers' in v or not V.lamp_reading(*re.findall(f.HOLES, f.plain(r[0]))[:2]))
Page(start(7, 'With power on, some of these faults destroy the XIAO.', ('meter',))
     + step('7.1', 'Nothing is plugged in, and the XIAO is still off. Set the meter to <b>beep.</b> Touch these pairs on the <b>back.</b> <b>None may beep.</b>', more='A short chirp is fine. The next page shows where the holes are.')
     + rows(('', 'Pairs', 'If they’re joined'), silent)
     + step('7.2', 'Now the pairs that belong together. Hold one tip on the first hole, and touch each of the others. <b>All should beep.</b>', more='The holes in brackets are only for the flowers.')
     + '<div class="pairs">' + ''.join(rows(('', 'From', 'To each of'), [(tick(), f'<b>{a}</b>', beeps(a, b)) for a, b in part]) for part in (BEEP[:6], BEEP[6:])) + '</div>', stage=7, kind='tight')
Page('<div class="middle">' + probe.svg() + '</div>'
     + step('7.3', 'Set the meter to <b>ohms, Ω.</b> Compare the readings.') + rows(('', 'Tips', 'Reading'), [(tick(), *r) for r in OHM])
     + check('Nothing beeps that shouldn’t, and everything beeps that should.', V.both('The ohm readings that match: {}.', ohms_of), f'With flowers: the chip’s notch is left, and the capacitor’s stripe over {minus}.',
             wrong='fix it, and do this whole stage again. Don’t plug it in.'), stage=7, kind='tight')

# ------------------------------------------------------------------ 8
Page(start(8, 'Now the XIAO goes on for good. Taking 14 pins off again is hard, so look twice.', ('iron', 'solder', 'meter'))
     + step('8.1', 'Put the <b>XIAO</b> on its pins. Its parts face you, and its <b>USB-C jack points down,</b> off the bottom edge.', S.board(ALL, ['XIAO'], width=124, up=16),
            more='The button marked <b>B</b> is at the top left, and <b>R</b> at the top right.', again=[(f.XIAO, 'the XIAO')])
     + f'<div class="row three">{S.xiao_ways()}</div>', stage=8)
pins = B.Map(128)
for one in ALL:
    pins.part('XIAO' if one == 'headers' else one)
pins.pads(wiring.PARTS['XIAO'][2])
EIGHT = (step('8.3', 'Rest the board on something dry that isn’t metal, with the XIAO on top. Plug the <b>charger</b> into the wall and into the XIAO.', parts=[f.CHARGER], more='No sensor and no light is connected yet.')
     + warn('A smell, smoke, or a part that gets hot?', 'Pull the charger out of the wall at once. Go back to stage 7.'))
Page(step('8.2', 'Solder the 14 short pins from the <b>front.</b>', pins.svg(), more='Keep solder off the two buttons and the antenna’s socket. Then set the meter to beep.')
     + ticks('No two neighboring pins of the XIAO beep.', f'<b>{at("XIAO", "5V")} and {at("XIAO", "3V3")}</b> don’t beep.')
     + EIGHT, stage=8)
volt = f.rows_after('| Red probe on')
where_to = B.Map(136)
for one in ALL:
    where_to.part('XIAO' if one == 'headers' else one)
gnd = V.GROUND
spots = [re.match(f.HOLES, f.plain(r[0]))[0] for r in volt]
where_to.pads([h for h in f.USED if h not in spots and h != gnd], 'done')
where_to.pads([gnd, *spots])
Page(step('8.4', f'Set the meter to <b>DC volts.</b> Hold the black tip on <b>{gnd}.</b> It’s ground, far from the 5 V. Touch these holes with the red tip, one after the other.', '<div class="middle">' + where_to.svg() + '</div>',
            more='Touch one hole at a time. The red tip must not touch two neighbors at once.')
     + rows(('', 'Red tip on', 'Reading'), [(tick(), md(r[0]) + (LAMPS if V.for_lamps(*re.findall(f.HOLES, r[0])) else ''), md(r[1])) for r in volt])
     + check('Every reading matches.', 'The charger is out of the wall again.', wrong='unplug it. Page <!--help--> says where to look for each wrong reading.'), stage=8, kind='tight')

# ------------------------------------------------------------------ 9
SENSOR = f.rows_after('| Sensor | Prepare')
ohms = ['4.7 kΩ', '2.4 kΩ', '1.9 kΩ', '1.6 kΩ']
assert all(x in f.SOURCE for x in ohms)
Page(start(9, 'One sensor at a time, with a test after each. You can leave out any of them.', ('iron', 'solder', 'tweezers', 'cutters', 'strippers', 'meter', 'laptop', 'cable'))
     + '<h2>How every sensor goes on</h2>'
     + f'<div class="row mid"><div style="width:80mm">{K.filled_hole()[1].svg()}</div><div class="grow"><p>Each sensor has its own column: 3V3, the power, in row 4. SDA in row 5. SCL in row 6. GND, ground, in row 7.</p>'
       '<p>Coat the wire’s end with solder. Melt the solder in the hole from the back, and push the wire in from the front. Hold the old wire or link down with <b>tweezers</b> until the solder is hard.</p></div></div>'
     + '<p><b>Unplug first, every time.</b> Never solder while the cable is in.</p>'
     + '<h2>After each sensor, do these five things</h2>'
     + ticks('<b>Unplugged,</b> with the tips on the <b>back.</b> Set the meter to Ω, red tip on <b>Q4,</b> black tip on <b>Q5.</b> Then black on <b>Q6.</b> Both read as the sensor’s step says.',
             'Set it to beep. <b>Q4, Q5, Q6</b> and <b>Q7</b> don’t beep with each other. <b>Q4</b> beeps with E3, <b>Q5</b> with K5, <b>Q6</b> with K6, <b>Q7</b> with E2.',
             'Plug the XIAO into the computer. Type <code>python3 tools/v2.py monitor</code>, and then <code>i2c scan</code>',
             'The sensor’s <b>address</b> is in the list. An address begins with <code>0x</code>.',
             'Unplug it again.')
     + info(f'<b>If the reading doesn’t change or the address is missing,</b> a wire isn’t connected, or SDA and SCL are swapped.', f'<b>The readings are for this order.</b> No light sensor? The first extra then reads about {V.pull("co2", "quality"):.1f} kΩ, and both together {V.pull("co2", "quality", "clock"):.1f} kΩ. Only the clock after the light sensor: {V.pull("co2", "light", "clock"):.1f} kΩ. '), stage=9, kind='tight')


def sensor_step(number, part, column, name, words, address, reading, order, colours, length, count, more=(), parts=(), need=''):
    return (step(number, words, parts=[part, *parts], more=more, need=need)
            + f'<div class="row mid"><div>{K.sensor_wires(column, order, colours).svg(width=122)}</div><div class="grow">'
            + rows(('', 'Wire', 'From', 'To'), [(tick(), colours[pin], word.replace('sensor ', ''), f'<b>{at(name, pin)}</b>') for word, pin in order], 'small') + '</div></div>'
            + f'<div class="info"><p><b>Test:</b> about <b>{reading}</b> from Q4 to Q5 and from Q4 to Q6. <code>i2c scan</code> lists <b><code>{address}</code></b>. {length}</p></div>')


cable_co2, cable_light = [{k: f.plain(v) for k, v in zip(('3V3', 'SDA', 'SCL', 'GND'), r[2:6])} for r in SENSOR[:2]]
loose = {'3V3': 'white', 'SDA': 'blue', 'SCL': 'blue', 'GND': 'black'}
names = lambda first: [(first, '3V3'), ('GND', 'GND'), ('SCL', 'SCL'), ('SDA', 'SDA')]
Page(sensor_step('9.1', f.CO2, 'Q', 'CO₂', 'Cut the <b>CO₂ sensor’s</b> cable to <b>180 mm,</b> and keep the end with the <b>white plug.</b> Solder its four wires to column <b>Q.</b>', '0x64', ohms[0],
                 [('sensor ' + dict(SDA='SDA', SCL='SCL', GND='GND').get(p, '3V3'), p) for p in reversed(cable_co2)], cable_co2, '', 1,
                 'Leave the two tiny switches on the sensor as they come, <b>off.</b> Is its address not 0x64? Then one is on. Strip the four cut ends, and plug the cable in. If its colors differ, go by the names on the sensor.')
     + sensor_step('9.2', f.LIGHT, 'R', 'Light', 'Cut the <b>QT cable</b> to <b>150 mm,</b> with one plug on it. Solder its wires to column <b>R.</b>', '0x10', ohms[1],
                   [('sensor ' + p, p) for p in reversed(cable_light)], cable_light, '', 1, 'Plug it into the socket that’s the upper one in the picture of 12.6. Here blue is SDA, and on the CO₂ sensor’s cable it’s SCL. Colors can differ: compare each wire with the name on the sensor, using the meter.', parts=[f.QT], need='light'), stage=9, kind='tight sensors')
Page(sensor_step('9.3', f.AIR, 'S', 'Air', '<b>Air quality.</b> Cut four wires of <b>90 mm:</b> 1 white, 2 blue, 1 black. Push them into the sensor from the side with the <b>chip,</b> and solder them. Then solder them to column <b>S.</b>', '0x59', ohms[2], names('VIN'), loose, '', 1,
                 'Its names are on that side too. Behind the sensor no wire may stand out more than 1.5 mm.', need='quality')
     + sensor_step('9.4', f.CLOCK, 'T', 'Clock', '<b>The clock.</b> Cut four wires of <b>90 mm,</b> as before. Push them into the holes <b>VCC, GND, SCL</b> and <b>SDA</b> from the side with the <b>chips,</b> and solder them. Then solder them to column <b>T.</b>', '0x68', ohms[3], names('VCC'), loose, '', 1,
                   'The holder for the coin cell is on the other side. No wire may stand out there more than 1.5 mm. Don’t use the pins that come with it, and leave the coin cell out for now. No housing? Leave the clock out: its coin cell needs a cover.', need='clock'), stage=9, kind='tight sensors')
Page('<h3>The wires of the two extras, from the side</h3><div class="middle">' + K.side_wires().svg() + '</div>'
     + warn('Two blue wires on each extra', 'SDA and SCL are both blue. Solder both ends of one wire before you start the other. If they’re swapped, no sensor answers.')
     + info('<b>A light on a sensor that stays on</b> would shine in the dark nursery. Put a dot of black tape on it.')
     + '<h2>Everything together</h2>' + step('9.5', 'Plug it into the computer once more, open the monitor, and type both commands.', more=typed('i2c scan', 'sensors'))
     + check('<code>i2c scan</code> lists the address of each sensor that you added: ' + ', '.join(f'<code>{f.plain(a)}</code> {md(b).split(".")[0]}' for a, b in f.rows_after('| Address')) + '.', '<code>sensors</code> says <b>ok</b> beside each, with a number that can be true. The first minutes it may say <b>warming up.</b>', 'It’s unplugged again.',
             wrong='pull or unsolder the last sensor that you added and scan again. Page <!--help--> has more.')
     + unproven('With all four sensors, their resistors together ask a little more current of the chips than they promise: 3.3 mA in place of 3. If sensors come and go only when all four are on, take the clock off. The file <code>docs/v2/wiring.md</code> says how to keep it.'), stage=9, kind='tight')

# ------------------------------------------------------------------ 10
LAMP = f.rows_after('| From | To | Wire')
Page(start(10, 'Each flower is a round board, called a Jewel. Left and right are as you see them from the <b>front.</b>', ('iron', 'solder', 'tweezers', 'cutters', 'strippers', 'meter'))
     + step('10.1', 'Cut six wires. Solder them to the <b>backs</b> of the Jewels, and to the main board.', K.light_wires(), parts=[(f.JEWEL, 2)],
            more='<b>Go by the names</b> on your Jewel. PWR may say 5V DC Power, IN Data Input, and OUT Data Out.')
     + rows(('', 'From', 'To', 'Wire', 'Cut to'), [(tick(), *(md(c) for c in r)) for r in LAMP], 'small'), stage=10, kind='tight')
A, D, G_ = at('Lights', '5 V'), at('Lights', 'data'), at('Lights', 'GND')
Page('<h2>While you solder 10.1</h2>'
     + ticks('<b>On the main board:</b> push each wire in from the <b>front,</b> as on page <!--links-->. Hold the old wire on the back with tweezers.', '<b>On the Jewels:</b> push each bare end in from the <b>back,</b> solder it there, and cut off what comes out at the front.',
             '<b>Both orange wires share the PWR hole</b> of the left Jewel. Twist them together first.',
             'It has two GND holes, one for each black wire. One is close to OUT: no bridge there.')
     + step('10.2', 'Check them with the meter on <b>beep,</b> with nothing plugged in.')
     + ticks(f'<b>{A}</b> beeps with PWR on both Jewels, and <b>{G_}</b> with GND on both.', f'<b>{D}</b> beeps with IN on the left Jewel, and with nothing on the right one.',
             'OUT on the left Jewel beeps with IN on the right one, and doesn’t beep with GND.', f'<b>{A}, {D}</b> and <b>{G_}</b> don’t beep with each other.')
     + step('10.3', 'Lay the Jewels on the table so that they face up and touch nothing. Plug the XIAO into the computer. The lights should stay <b>dark.</b>')
     + step('10.4', 'Open the monitor and start the light test. The lights are bright: don’t look straight into them.', more=typed('lights test') + 'The left flower shows red, green, blue and white: first its middle, then its ring. Then the right one does. At the end all light up for 3 seconds. Then type:' + typed('lights off'))
     + check('The lights stayed dark when you plugged it in.', 'Left came first, then right. The colors came in the right order: red, green, blue, white.', 'It’s unplugged again.',
             wrong='<b>only the left one lights:</b> check the wire from OUT to IN. <b>Wrong colors:</b> copy <code>device.example.json</code> to <code>device.local.json</code>, change <code>GRBW</code> to <code>GRB</code> in it, and upload again. <b>Nothing lights:</b> see page <!--help-->.'), stage=10, kind='tight')

# ------------------------------------------------------------------ 11
# The room that the model keeps between the fuse and the cables beside it, in whole mm
FUSE_ROOM = int(f.wiring.PARTS['Fuse'][0][0] - max(x1 for x0, x1, y0, y1, *_ in M.real.lanes()['CO2 wires'] if y0 < 63 and x1 < -15))
assert FUSE_ROOM >= 4
Page(start(11, 'A second program, the bench test, pushes the lights harder than Clover ever does. It shows whether the fuse and the charger can be trusted.', ('laptop', 'cable'))
     + warn('Stay beside it', 'Never leave the bench test running alone. If you stop between 11.2 and 11.6, it’s still on Clover: unplug it, and don’t use it yet. If anything smells, softens or gets very hot, pull the charger out of the wall.')
     + step('11.1', 'Plug it into the computer. Connect Clover to your home Wi-Fi, with your own network and password. Keep the quotation marks.', need='either', more=typed('python3 tools/v2.py monitor', 'wifi set "network" "password"', 'wifi') + 'Write down how strong the signal is, in dBm: __________')
     + step('11.2', need='flowers', do='Leave the monitor with Ctrl and C. Load the bench test.', more=typed('python3 tools/v2.py bench') + 'The lights stay dark. Your settings are kept.')
     + step('11.3', need='flowers', do='Unplug it from the computer. Plug it into the <b>charger that you’ll really use,</b> and open the bench test over Wi-Fi.', more=typed('python3 tools/v2.py bench --wifi', 'status') + 'The computer has to be on the same Wi-Fi. To stop a run, press Enter, or pull the plug.', again=[(f.CHARGER, 'charger')]), stage=11, kind='tight')
Page(step('11.4', need='flowers', do='<b>Test the fuse.</b> Type both lines, and watch for one minute. Don’t touch the fuse.', more='<b>First put the board on a plate, a tile or another surface that heat can’t harm.</b> Lay the loose wires at least ' + f'{FUSE_ROOM} mm away from the fuse. It can get hotter than 100 °C.' + typed('fuse', 'yes'))
     + check('The lights go out, or sink to a faint glow, within the minute. The window goes on counting.', 'Unplug it for a few minutes. Plug it in, and open the bench test as in 11.3. <code>cap</code> and <code>yes</code> light them again. Press Enter to stop.', title='Pass',
             wrong='<b>the lights are still bright after the minute: the fuse has failed.</b> Unplug it. Look for a bridge from A1 to C1, and read whether the fuse says XF025. Put in another one from the pack, and test again. Does it fail twice? Don’t use this build, and report it. If the window stops counting too, the charger gave up first: try another one.')
     + step('11.5', need='flowers', do='<b>Test the charger.</b> The lights and the Wi-Fi work as hard as they can for 10 minutes. Stay near it, and keep the computer awake.', more=typed('supply', 'yes') + 'If the charger is too weak, Clover restarts, and the test stops early.')
     + '<p><b>This is right.</b> It ends like this. Your voltage will differ:</p>' + typed('supply stopped after 600 s: time limit. The lights are off.', 'Lowest supply in this run: 5.02 V', sees=True)
     + check('It ran for all 600 seconds, and stopped with <code>time limit</code>', 'The lowest supply is <b>4.75 V</b> or more.', title='Pass', wrong='use a better charger or a shorter cable, and test again. <b>It said Wi-Fi was lost?</b> Move the router closer, and test again.'), stage=11, kind='tight')
Page(info('<b>Why the charger test in 11.5?</b> A charger that is too weak makes Clover restart. Your entries stay saved. If that happens later, the app says <b>The Clover box has low power.</b>', '<b>Did <code>status</code> say 2.4 GHz, and your router has 5 GHz too?</b> Type <code>band 5</code>, open the window again, and repeat the test: 5 GHz takes more power. A restart sets it back.')
     + step('11.6', need='flowers', do='Put the normal program back. Unplug the charger, connect the computer, and type:', more=typed('python3 tools/v2.py upload', 'python3 tools/v2.py monitor', 'status') + '<b>Without --erase.</b> The first line of the answer begins with Clover 2.')
     + step('11.7', need='flowers', do='<b>Dark start.</b> Pull out the computer’s cable, and connect the charger. Plug it into the wall socket 20 times, five seconds apart. Watch the lights.')
     + check('No flash, not even a short one.', 'The normal program is back on.', 'The charger is out of the wall.', wrong='check links d, e and f, and the 10 kΩ resistor.')
     + unproven('Nobody has done any of these checks yet. They were only tried on a computer. If yours pass or fail, please report it.')
     + step('11.8', need='table', do='Connect the computer. Forget your home Wi-Fi, so that stage 15 can begin.', more=typed('python3 tools/v2.py monitor', 'wifi forget')), stage=11)

# ------------------------------------------------------------------ 12
ORDER = ['co2', 'light', 'board', 'jewels', 'wires', 'clock', 'air']
rest = lambda *without: [x for x in ORDER if x not in without]
LOW = dict(scale=1.42, window=(4, 26, 5, 172, 80))         # what each picture shows: the lower half, the middle, the top, all
MIDDLE = dict(scale=1.42, window=(0, 72, 5, 172, 82))
HIGH = dict(scale=1.42, window=(0, 104, 5, 172, 82))
ALLOF = dict(height=82)
KEYS = dict(scale=1.2, window=(0, 82, 8, 160, 63))
Page(start(12, 'The board, the sensors and the lights go into the base as one piece, with their wires on. The pictures show both extras too: pass over what you don’t have.', ('driver',))
     + step('12.1', f'Hold the <b>empty</b> base on the wall, where Clover will hang. Mark its two screw holes with a <b>pencil.</b>', '<div class="middle">' + K.wall_marks().svg(width=50) + '</div>', parts=[f.P_BASE],
            more='One is straight above the other. The lower hole is a short slot: mark its middle. Take the base away. Page <!--place--> says where Clover may hang. Don’t drill through the base, or near cables and pipes.')
     + step('12.2', 'Lay the base on the table. Lay everything on it, loosely, as here.', S.on_base(new=ORDER, up=38, width=None, height=74), more='Don’t tighten anything yet. The raised word BOOT is towards you.'), stage=12, kind='tight')
Page(step('12.3', '<b>Clock.</b> Slide the coin cell into its holder, + side in sight. Turn the clock so that the cell faces the base. Drive in two screws.', S.on_base(old=rest('clock'), new=['clock'], screwing=['clock'], **LOW), parts=[f.CELL, (f.M2, f.SCREWS['Clock'])], need='clock', more='Snug is enough. <b>Lock spare coin cells away from children,</b> and from now on the open base too, whenever you stop.')
     + step('12.4', 'Screw down the <b>CO₂ sensor,</b> at the lower left. Put a printed washer under each screw head.', S.on_base(old=rest('co2'), new=['co2'], screwed=['clock'], screwing=['co2'], **LOW),
            parts=[(f.P_WASHER, 2), (f.M2, f.SCREWS['CO₂ sensor'])], more='Its white plug points up, to the board.'), stage=12, kind='tight')
Page(step('12.5', '<b>Air quality sensor,</b> at the lower right. One washer, one screw.', S.on_base(old=rest('air'), new=['air'], screwed=['clock', 'co2'], screwing=['air'], **LOW), parts=[(f.P_WASHER, 1), (f.M2, f.SCREWS['Air quality sensor'])], need='quality', more='Its wires point up.')
     + step('12.6', '<b>Light sensor,</b> on the left. Two screws, in the holes on its right.', S.on_base(old=rest('light'), new=['light'], screwed=['clock', 'co2', 'air'], screwing=['light'], **MIDDLE), parts=[(f.M2, f.SCREWS['Light sensor'])], need='light',
            more='The sensor looks to the left, out of the arch. The cable is in the upper socket.'), stage=12, kind='tight')
Page(step('12.7', '<b>Perfboard.</b> Four screws, one in each corner.', S.on_base(old=rest('board'), new=['board'], screwed=['clock', 'co2', 'air', 'light'], screwing=['board'], **MIDDLE), parts=[(f.M2, f.SCREWS['Perfboard'])],
          more='The XIAO’s jack points down. You tried the corner holes in 3.3. If one is still tight, don’t drill now: leave that screw out. Three hold the board.')
     + step('12.8', '<b>Jewels.</b> Two screws each.', S.on_base(old=rest('jewels'), new=['jewels'], screwed=['clock', 'co2', 'air', 'light', 'board'], screwing=['jewels'], **HIGH), parts=[(f.M2, f.SCREWS['Jewels'])], need='flowers',
            more='The one with the wires from the board is on the left. Lead the wires between the two <b>just above</b> the round hole for the wall screw.'), stage=12, kind='tight')
SCREWED = ['clock', 'co2', 'air', 'light', 'board', 'jewels']
Page(step('12.9', '<b>Wires.</b> Lead the cables of the CO₂ and the light sensor up beside the light sensor, then along the top edge of the board, and down to columns Q to T.', S.on_base(old=rest('wires'), new=['wires'], screwed=SCREWED, scale=1.42, window=(0, 74, 5, 172, 64)),
            more=f'<b>No wire may come within {FUSE_ROOM} mm of the yellow fuse,</b> at the left of the board. It can get hotter than 100 °C. Hold the cables to the base with a strip of black tape beside the light sensor. <b>With flowers:</b> curl the lights’ wires round the left Jewel, lower than its lights.')
     + step('12.10', '<b>Antenna.</b> Lead its thin cable straight up, over the wires and through the two slotted guides. Hold it on the raised pad at the top with <b>tape.</b>', S.on_base(old=ORDER, screwed=SCREWED, more_new=antenna(), width=None, height=73),
          more='The cable is only just long enough: 78 mm for a way of 76 mm. <b>Leave the paper on its back.</b> In 14.3 it comes off once more, because the cable passes in front of a wall screw. The writing is upright.'), stage=12, kind='tight')
def size(spot):
    """A piece of foam, in whole millimeters: across, up and thick."""
    x0, x1, y0, y1, z0, z1 = spot
    return '\u00a0×\u00a0'.join(f'{q:.0f}' for q in (x1 - x0, y1 - y0, z1 - z0)) + '\u00a0mm'


stuck = antenna() + S.foam('slots', 'light', 'rings')
Page(step('12.11', '<b>Black foam,</b> in six places. Cut the pieces from the sheet.', S.foam_places(), S.on_base(old=ORDER, screwed=SCREWED, more_new=S.foam('light'), scale=1.9, window=(-34, 64, 8, 74, 54)),
          parts=[(f.FOAM, 'a little')], more=f'<b>1, 2:</b> in both slots of the panel, {size(M.FOAM["slots"][0])}, also where no wire passes. It keeps warm air away from the sensors below. <b>3:</b> over the small sensor on the light sensor’s board, {size(M.FOAM["light"][0])}. Leave its left side free: it looks out there. <b>With flowers, 4:</b> over the wires at the left Jewel, {size(M.FOAM["rings"][0])}. <b>5, 6:</b> over the wires between the flowers, {size(M.FOAM["rings"][1])}. The sizes are across, up and thick.')
     + step('12.12', '<b>Boot key,</b> over the wires. Two screws at its top end.', S.on_base(old=ORDER, screwed=SCREWED, more_old=stuck, more_new=S.key(12), screwing=['key'], screw_up=26, **KEYS), parts=[f.P_KEY, (f.M2, f.SCREWS['Boot key'])],
            more='Push its lower end. You should feel the XIAO’s button click, and the key should spring back.'), stage=12, kind='tight')
Page(step('12.13', '<b>Test everything now,</b> while you can reach it. Plug the cable of the computer into the XIAO from below, and open the monitor.', more=typed('python3 tools/v2.py monitor', 'i2c scan', 'sensors', 'lights test', 'lights off', 'wifi'))
     + f'<div class="row"><div style="width:56mm">{S.done_pic()}</div><div class="grow">' + check('Every sensor answers.', 'With flowers: both show all colors.', 'With flowers: press the Boot key once. Both light for 5 seconds.', 'The Wi-Fi signal is about as strong as in 11.1.', 'Everything lies flat, and no wire is under a screw.', 'It’s unplugged again.',
             wrong='loosen the last part that you screwed down, and look for a pinched wire or a plug that isn’t fully in.') + '</div></div>'
     + info('<b>Weaker Wi-Fi than on the bench?</b> Look at the antenna’s small plug, and at whether its cable lies along the lights’ wires. A number closer to zero is stronger: −50 dBm is better than −70 dBm.')
     + unproven('Whether everything fits and stays put. The models have room for every part, and nobody has pushed real wires into the real plastic. The fuse has 2.6 mm of air around it. Whether that is enough when it gets hot isn’t measured.'), stage=12)

# ------------------------------------------------------------------ 13
Page(start(13, 'You close the housing on the table, and see how warm it gets. Then it comes apart again for the wall. If you stop between 13.3 and 13.8, the bench test is still on Clover: don’t use it yet. With flowers you also need the charger and tape.', ('driver', 'laptop', 'cable', 'probe'))
     + step('13.1', 'Turn the <b>arch</b> over. Drop a petal <b>mask</b> into each ring, with its small nick towards the straight edge.', S.arch_inside('masks'), parts=[f.P_ARCH, (f.P_MASK, 2)], more='The two masks have different petals. Either one can go left.'), stage=13)
Page(step('13.2', 'Squeeze a <b>liner ring</b> and push it in behind each mask, with its slit towards the straight edge. It springs open and holds the mask.', S.arch_inside('liners'), parts=[(f.P_LINER, 2)])
     + step('13.3', 'Load the bench test again, while you can still reach the jack.', need='flowers', more=typed('python3 tools/v2.py bench') + 'Then pull out the computer’s cable. Push in the charger’s, from below, and lay it in its groove. The charger isn’t in the wall yet.'), stage=13)
Page(step('13.4', 'Hook the <b>arch</b> over the top of the base, press it flat, and slide it up until it <b>clicks.</b>', S.close_arch(), more='If a light press isn’t enough, don’t force it. A ring is lying on a wire.')
     + step('13.5', f'Turn a screw {no(f.M2)} into the hole in the <b>planter’s</b> floor until it holds itself. Slide the planter up, and tighten the screw from below.', S.close_planter(), parts=[f.P_PLANTER, (f.M2, 1)], more='This screw locks both parts. The planter doesn’t click.'), stage=13, kind='tight')
Page(step('13.6', 'Stand it at the edge of a table, with its back against a wall and its cable over the edge. Plug in the charger, open the bench test over Wi-Fi, and start the hour.', need='flowers', more=typed('python3 tools/v2.py bench --wifi', 'cap', 'yes') + 'Keep the openings free. Tape the thermometer’s probe where the outside feels warmest. Stay near it, and keep the computer awake.')
     + check('After an hour the outside is at <b>45 °C or less,</b> and doesn’t get any warmer.', 'Nothing smells, softens or changes shape.', title='Pass', wrong='<b>as soon as it’s warmer than 45 °C, or smells, unplug it.</b> Don’t use it, and report it.')
     + step('13.7', 'If it’s plugged in, unplug it. Loosen the screw below until the planter slides down. Pull the arch 2 mm down, and then towards you.', S.open_pic(), more='The screw stays in the planter. <b>Without flowers</b> there was nothing to heat: you only tried whether it closes.'), stage=13, kind='tight')
Page(step('13.8', 'Connect the computer. Put the normal program back, and forget your Wi-Fi.', more=typed('python3 tools/v2.py upload', 'python3 tools/v2.py monitor', 'status', 'wifi forget') + 'Clover forgets only the network. On the wall it then starts its own setup Wi-Fi by itself, and you choose the network on your phone.')
     + check('<code>status</code> begins with <b>Clover 2.</b>', 'The coin cell is in, if you have the clock.', 'It’s unplugged.', wrong='upload again, without --erase. In 15.3 <b>Clover setup</b> only appears after <code>wifi forget</code>.')
     + warn('Before it goes on the wall', 'Look back at the checks of stages 11 and 13. If one is still open, Clover may hang there, and must not run while nobody is awake in the home.'), stage=13)

# ------------------------------------------------------------------ 14
Page(start(14, 'Two screws hold the base. Everything stays unplugged from the wall until the last step. You also need the drill bit for the anchors, and perhaps a flat file.', ('drill', 'driver', 'cutters'))
     + step('14.1', 'Drill at your two marks and put in the <b>anchors.</b> With a wooden stud behind a mark, you need no anchor there.', S.anchors(), more='Use the drill bit that the pack of the anchors names. Check for cables and pipes first.', parts=[(f.WALL_SCREW, 2)])
     + step('14.2', 'Push the <b>cable tie</b> into the hole on the left of the cable’s groove, teeth towards you. Pull its tip out on the right of the groove. <b>Both ends stay in front of the base.</b>', S.tie_pic(), parts=[f.TIE], more='Don’t close it yet. If the tip of a small screw stands out at the back of the base, file it flat.'), stage=14, kind='tight')
Page(step('14.3', 'Take the <b>antenna</b> off its pad and its cable out of both guides. Let it hang at the side. Now screw the <b>base</b> to the wall with the two screws.', S.wall_screws(), more='The cable passes right in front of the upper screw, and it’s too short to pull aside. Don’t pull at its plug. The lower screw sits where the charger’s plug goes, so do this before the cable. Use a hand screwdriver for the last turns.'), stage=14, kind='tight')
Page(step('14.4', 'Lead the antenna’s cable back through <b>both guides.</b> Peel off the paper, and stick the <b>antenna</b> to its pad.', S.wall_antenna(), more='It passes in front of the screw’s head and doesn’t touch it. Is its small plug still flat on the XIAO? If it came off, press it on again.')
     + step('14.5', 'Push the <b>cable</b> up into the XIAO and lay it in its groove. Close the tie round it. Cut off the tie’s end.', S.on_wall(['wall', 'base'], ['cable', 'tie'], height=76), more='Pull gently: the plug must not move. The charger isn’t in the wall socket yet.'), stage=14, kind='tight')
Page(step('14.6', 'Hook the <b>arch</b> over the top of the base, press it flat, and slide it up until it <b>clicks.</b>', S.wall_arch())
     + step('14.7', 'Hold the <b>planter</b> just below its place, press it flat and slide it up. Keep a hand under it, and tighten its screw from below.', S.wall_planter(), more='Stop when it’s snug. <b>It keeps the coin cell away from children.</b> Check it now and then.'), stage=14, kind='tight')
Page(step('14.8', 'Lay the cable in its <b>cord cover,</b> all the way down to the socket. Plug the charger into the wall.', '<div class="middle">' + K.cot_room().svg() + '</div>', parts=[f.COVER], more='Any cable that a child can reach has to be covered.')
     + check('Clover and its whole cable are at least <b>1 m (3 ft)</b> from the crib.', 'The arch and the planter don’t move when you push them lightly.', 'The planter’s screw is tight.',
             wrong='take it down and choose another place, or open it and look for a wire under a ring.')
     + info('<b>To open Clover later:</b> pull the charger out of the wall. Loosen the screw below, slide the planter down, and pull the arch down and off.')
     + unproven('How strong the wall screws, the tongues of the arch and the cable tie are. Nobody has pulled on them. Hang it where it can’t fall on anyone.'), stage=14)
