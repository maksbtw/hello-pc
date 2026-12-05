/** Reading levels used by curated component descriptions. */
export type PartLevel = 'noob' | 'expert';

export type LevelText = Record<PartLevel, string>;

export type PartName =
  | 'Case'
  | 'Motherboard'
  | 'CPU'
  | 'Cooler'
  | 'RAM'
  | 'GPU'
  | 'SSD'
  | 'PSU'
  | 'Mouse'
  | 'Monitor';

export interface PartType {
  /** Stable key for selection and AI context. */
  id: string;
  name: string;
  tagline: string;
  description: LevelText;
  /** Short, atomic statements suitable as grounded AI context. */
  facts: string[];
  parameters: Record<string, string>;
}

export interface PartDescription {
  title: string;
  tagline: string;
  description: LevelText;
  facts: string[];
  types: PartType[];
}

export const parts: Record<PartName, PartDescription> = {
  Case: {
    title: 'Case',
    tagline: 'Protects the parts and gives them a place to mount and air to breathe.',
    description: {
      noob: 'The case is the skeleton of the computer. It holds the parts in place, protects them and helps carry heat away.',
      expert: 'The case provides mounting points, sets which component form factors fit, and affects airflow and noise.',
    },
    facts: [
      'The case holds the parts in fixed positions.',
      'The case format limits the motherboard size and graphics card length you can fit.',
      'Vents and fan placement affect airflow.',
    ],
    types: [
      {
        id: 'mid-tower-atx', name: 'Mid-tower ATX', tagline: 'A standard ATX case with room for typical parts.',
        description: {
          noob: 'A popular medium-sized case made for a standard ATX motherboard. It usually fits a typical graphics card and cooler.',
          expert: 'A mid-tower ATX case takes an ATX motherboard; maximum GPU length, CPU cooler height and supported radiators depend on the model.',
        },
        facts: ['A mid-tower ATX case is made to hold an ATX motherboard.', 'Maximum graphics card length and CPU cooler height depend on the case model.', 'Fan and radiator mounts depend on the case model.'],
        parameters: { 'Case type': 'mid-tower', 'Motherboard format': 'ATX', 'Compatibility': 'check the maximum dimensions listed by the maker' },
      },
    ],
  },
  Motherboard: {
    title: 'Motherboard',
    tagline: 'Connects the parts and decides which parts work together.',
    description: {
      noob: 'The motherboard is where the processor, memory, drives and other parts plug in.',
      expert: 'The motherboard provides the CPU socket, memory and expansion slots, plus controllers and connectors.',
    },
    facts: ['The processor socket must match the processor.', 'The motherboard sets the supported memory type and number of slots.', 'The case must support the board size.'],
    types: [
      { id: 'atx', name: 'ATX', tagline: 'A full-size board with plenty of slots and connectors.', description: { noob: 'A large motherboard with room for more cards and connectors.', expert: 'ATX is a board format measuring 305 × 244 mm; it has more room for slots than smaller formats.' }, facts: ['The standard ATX size is 305 × 244 mm.', 'The case must list ATX support.'], parameters: { 'Size': '305 × 244 mm', 'Expansion': 'usually more slots than smaller formats' } },
      { id: 'micro-atx', name: 'microATX', tagline: 'A smaller board that still leaves basic room to expand.', description: { noob: 'A slightly smaller board, often cheaper, that fits in many cases.', expert: 'microATX is at most 244 × 244 mm and fits in a case that supports microATX or ATX.' }, facts: ['The maximum microATX size is 244 × 244 mm.', 'The number of expansion slots depends on the board.'], parameters: { 'Maximum size': '244 × 244 mm', 'Expansion': 'depends on the model' } },
      { id: 'mini-itx', name: 'Mini-ITX', tagline: 'A small board for compact computers.', description: { noob: 'A very small motherboard for small cases.', expert: 'Mini-ITX measures 170 × 170 mm; it usually has one PCIe slot and two memory slots, depending on the model.' }, facts: ['The standard Mini-ITX size is 170 × 170 mm.', 'A smaller format usually has fewer expansion slots.'], parameters: { 'Size': '170 × 170 mm', 'Priority': 'a compact build' } },
    ],
  },
  CPU: {
    title: 'Processor',
    tagline: 'Runs program instructions and coordinates the whole computer.',
    description: {
      noob: 'The processor does the calculations and carries out program commands. Think of it as the worker that gets the computer’s jobs done.',
      expert: 'A CPU fetches, decodes and executes instructions; performance depends on microarchitecture, core count, clock speed and power limits, among others.',
    },
    facts: ['The processor executes program instructions.', 'Cores can run many tasks in parallel.', 'Processor compatibility depends on the socket and motherboard support, among others.'],
    types: [
      { id: 'desktop', name: 'Desktop', tagline: 'A processor for a desktop computer.', description: { noob: 'A processor for a computer that sits on a desk. It can often be paired with a powerful cooler.', expert: 'Desktop CPUs are designed for desktop platforms; they need a matching socket, board and cooling solution.' }, facts: ['A desktop processor must match the motherboard socket.', 'Power draw and heat depend on the model and the load.'], parameters: { 'Platform': 'desktop computer', 'Compatibility': 'board socket and chipset' } },
      { id: 'mobile', name: 'Laptop (mobile)', tagline: 'A processor designed around limited power and space.', description: { noob: 'A processor for a laptop, built to work in a small body and save battery.', expert: 'Mobile CPUs are integrated into the laptop platform and tuned to its power, cooling and battery-life limits.' }, facts: ['Mobile processors are chosen for a specific laptop design.', 'Whether you can upgrade depends on how the processor is mounted in the laptop.'], parameters: { 'Platform': 'laptop', 'Priority': 'performance on a limited power budget' } },
      { id: 'server', name: 'Server', tagline: 'A processor built for long runs and server work.', description: { noob: 'A processor for a server, which runs services or calculations for many users.', expert: 'Server CPUs are built for many-core platforms and may support features such as ECC memory; the details depend on the model.' }, facts: ['A server CPU’s features depend on the platform.', 'Many server platforms support ECC memory.', 'A server processor needs a matching board and cooler.'], parameters: { 'Platform': 'server or workstation', 'Typical use': 'services, virtualization, computation' } },
    ],
  },
  Cooler: {
    title: 'Cooler',
    tagline: 'Carries heat away from the processor so it can run safely.',
    description: {
      noob: 'The processor gets very hot while it works. The cooler takes that heat away and releases it into the air.',
      expert: 'The cooling system moves heat from the CPU’s IHS into a heatsink and then into the surroundings; how well it works depends on load and airflow.',
    },
    facts: ['The cooler must fit the processor socket.', 'The heatsink releases heat into the air.', 'Thermal paste fills the tiny gaps between the processor and the cooler’s base.'],
    types: [
      { id: 'air', name: 'Air', tagline: 'A heatsink and fan cool the processor.', description: { noob: 'Metal fins take in the heat, and a fan pushes air through them.', expert: 'Air cooling uses a base, heat pipes, a heatsink and a fan; performance depends on the design and the airflow in the case.' }, facts: ['Air cooling needs no liquid pump.', 'The heatsink must be short enough to fit in the case.'], parameters: { 'Parts': 'heatsink, heat pipes, fan', 'Fit limit': 'heatsink height and room around the socket' } },
      { id: 'aio', name: 'Liquid AIO', tagline: 'A sealed liquid loop carries heat to a radiator.', description: { noob: 'Liquid flows between a block on the processor and a radiator with fans.', expert: 'An AIO is a factory-sealed liquid loop with a pump block, tubes and a radiator; it needs room to mount the radiator.' }, facts: ['An AIO contains a pump, a water block, tubes and a radiator.', 'The radiator size decides whether it fits the case’s mounts.', 'An AIO still needs fans to cool the radiator.'], parameters: { 'Parts': 'pump block, tubes, radiator, fans', 'Fit limit': 'radiator size and position' } },
      { id: 'custom-loop', name: 'Custom liquid loop', tagline: 'A larger liquid loop built to fit the computer.', description: { noob: 'You pick the pump, tubes, reservoir and radiators yourself. A loop like this can cool several parts.', expert: 'A custom loop is built from separately chosen blocks, a pump, a reservoir, tubing and radiators; it needs assembly, filling and regular checks.' }, facts: ['A custom loop can cool both the CPU and the GPU.', 'The pump pushes the liquid through the loop.', 'The loop needs a leak test and regular maintenance.'], parameters: { 'Parts': 'blocks, pump, reservoir, tubing, radiators', 'Priority': 'freedom to configure' } },
    ],
  },
  RAM: {
    title: 'RAM',
    tagline: 'Holds the data the computer is using right now, temporarily.',
    description: {
      noob: 'RAM is the computer’s fast, temporary workbench. When the computer turns off, everything on it is gone.',
      expert: 'DRAM holds active data and instructions; it is volatile, and its generation must be supported by the processor and motherboard.',
    },
    facts: ['RAM is volatile and loses its contents when power is cut.', 'More capacity lets it hold more active data.', 'The memory type must match the motherboard and processor.'],
    types: [
      { id: 'ddr4', name: 'DDR4', tagline: 'A widespread generation of main memory.', description: { noob: 'The older of the two RAM types shown. It only works with a board and processor that support DDR4.', expert: 'DDR4 is the fourth generation of Double Data Rate SDRAM; DDR4 modules have a different notch from DDR5 and cannot be swapped for it.' }, facts: ['A DDR4 module does not fit a DDR5 slot.', 'The processor and motherboard must both support DDR4.'], parameters: { 'Generation': 'DDR4', 'Compatibility': 'a motherboard and processor that support DDR4' } },
      { id: 'ddr5', name: 'DDR5', tagline: 'A newer memory generation with its own platform and module.', description: { noob: 'A newer type of RAM. It needs a motherboard and processor made for DDR5.', expert: 'DDR5 is the fifth generation of Double Data Rate SDRAM; its module layout and power delivery differ from DDR4, and the two are not compatible.' }, facts: ['DDR5 modules do not fit DDR4 slots.', 'The processor and motherboard must both support DDR5.', 'The actual speed depends on platform support and memory settings.'], parameters: { 'Generation': 'DDR5', 'Compatibility': 'a motherboard and processor that support DDR5' } },
    ],
  },
  GPU: {
    title: 'Graphics card',
    tagline: 'Prepares the image that goes to the screen.',
    description: {
      noob: 'The GPU draws the picture in games and programs. It can be part of the processor or a separate card.',
      expert: 'A GPU runs parallel graphics computations, and a graphics card pairs the GPU chip with memory, power delivery and video outputs.',
    },
    facts: ['The GPU does graphics computations.', 'A dedicated graphics card has its own video memory.', 'Integrated graphics use the processor’s resources and system memory.'],
    types: [
      { id: 'integrated', name: 'Integrated (iGPU)', tagline: 'A graphics chip built into the processor or system-on-chip.', description: { noob: 'The graphics are part of the computer’s main chip. No separate big card needed.', expert: 'An iGPU shares system memory and the platform’s power budget; whether you have one depends on the specific CPU or SoC.' }, facts: ['An iGPU usually uses system memory.', 'Not every processor has integrated graphics.', 'iGPU performance depends on the chip and the memory setup.'], parameters: { 'Graphics memory': 'shared system memory', 'Mounting': 'built into the CPU or SoC' } },
      { id: 'dedicated', name: 'Dedicated', tagline: 'A separate card with its own chip and usually its own video memory.', description: { noob: 'A separate card for graphics and games. It has its own memory and plugs into the motherboard.', expert: 'A dedicated GPU usually sits in a PCIe x16 slot, has its own VRAM and may need extra power cables.' }, facts: ['A dedicated card has its own VRAM.', 'The card needs the right slot and room in the case.', 'Power requirements depend on the card model.'], parameters: { 'Graphics memory': 'its own VRAM', 'Interface': 'usually PCIe x16', 'Power': 'depends on the model' } },
    ],
  },
  SSD: {
    title: 'Drive',
    tagline: 'Keeps the system, programs and files even when the computer is off.',
    description: {
      noob: 'The drive is the computer’s long-term storage. Files saved on it stay there after the power goes off.',
      expert: 'Storage holds data non-volatilely; the medium and the interface affect throughput, latency, capacity and price.',
    },
    facts: ['The drive keeps data when the computer is off.', 'An HDD stores data magnetically on platters.', 'An SSD stores data in flash memory and has no moving platters.', 'NVMe is a storage protocol that usually runs over PCIe.'],
    types: [
      { id: 'hdd', name: 'HDD (spinning)', tagline: 'Cheap, roomy storage on spinning platters.', description: { noob: 'Data is written magnetically onto spinning platters. HDDs often give lots of space for little money, but they are slower than SSDs.', expert: 'An HDD uses magnetic platters and a moving head; typical speeds are 5400 or 7200 rpm, and mechanical delays limit random access.' }, facts: ['An HDD stores data magnetically on spinning platters.', 'An HDD has moving parts and is more sensitive to shocks while running than an SSD.', 'Typical speeds are 5400 or 7200 rpm.', 'Internal computer HDDs often use the SATA interface.'], parameters: { 'Medium': 'magnetic platters', 'Typical interface': 'SATA', 'Typical spin speed': '5400 or 7200 rpm', 'Behavior': 'higher random-access latency than an SSD' } },
      { id: 'sata-ssd', name: 'SATA SSD', tagline: 'A solid-state drive that uses the SATA interface.', description: { noob: 'An SSD with no moving parts. It starts programs quickly, but the older SATA interface holds it back.', expert: 'A SATA SSD uses flash memory and the ATA protocol over SATA; the 6 Gb/s SATA link limits transfers to about 550 MB/s in practice.' }, facts: ['An SSD stores data in flash memory.', 'An SSD has no moving platters or head.', 'A SATA SSD uses the SATA interface.', 'The 6 Gb/s SATA interface limits a SATA SSD’s real-world transfer speed.'], parameters: { 'Medium': 'flash memory', 'Interface': 'SATA 6 Gb/s', 'Typical sequential read': 'up to about 550 MB/s', 'Format': '2.5-inch or M.2 SATA' } },
      { id: 'nvme-ssd', name: 'M.2 NVMe SSD', tagline: 'A compact SSD that uses the NVMe protocol over PCIe.', description: { noob: 'A small drive that plugs straight into the board. NVMe over PCIe can move data much faster than SATA.', expert: 'M.2 names the module format and NVMe the protocol; the drive talks over PCIe lanes, and its throughput depends on the PCIe generation and lane count.' }, facts: ['M.2 is a connector and module format, not a protocol.', 'NVMe is a storage protocol used over PCIe.', 'Drive speed depends on the PCIe generation, lane count and controller.', 'Not every M.2 slot supports NVMe.'], parameters: { 'Medium': 'flash memory', 'Typical format': 'M.2 2280', 'Protocol': 'NVMe', 'Interface': 'PCIe; speed depends on generation and lane count' } },
    ],
  },
  PSU: {
    title: 'Power supply',
    tagline: 'Gives the parts power at the right voltage.',
    description: {
      noob: 'The power supply takes electricity from the wall socket and gives the computer the power it needs to run.',
      expert: 'A PSU converts mains AC into regulated DC rails and distributes them to the components; choosing one means weighing wattage, connectors and build quality.',
    },
    facts: ['The power supply converts alternating current from the mains into the direct current the computer uses.', 'The power supply needs the right connectors for the board and graphics card.', 'The required wattage depends on the build and how much power it draws.'],
    types: [
      { id: 'atx-psu', name: 'ATX', tagline: 'The standard power supply size for many desktops.', description: { noob: 'A typical desktop power supply. Before buying, check that it fits in the case.', expert: 'An ATX PSU follows the ATX size and connector standard; whether its length and cabling fit depends on the case and the PSU model.' }, facts: ['ATX is a common power supply format in desktops.', 'Wattage, efficiency and included cables vary between models.', 'The power supply’s dimensions must fit the case.'], parameters: { 'Format': 'ATX', 'Wattage': 'chosen to suit the build', 'Cabling': 'fixed, semi-modular or fully modular depending on the model' } },
      { id: 'sfx-psu', name: 'SFX', tagline: 'A smaller power supply for compact cases.', description: { noob: 'A smaller power supply for small computers. It can often go into a bigger case with an adapter.', expert: 'SFX is a compact PSU format; before installing, check the supported format, the PSU length and the room for cables.' }, facts: ['SFX is a smaller format than a typical ATX PSU.', 'Not every case supports SFX without an adapter.', 'The compact size can limit wattage options and noise levels, depending on the model.'], parameters: { 'Format': 'SFX', 'Use': 'compact builds', 'Compatibility': 'a case that supports SFX, or a suitable adapter' } },
    ],
  },
  Mouse: {
    title: 'Mouse',
    tagline: 'Turns hand movement and clicks into commands for the computer.',
    description: {
      noob: 'The mouse lets you move the pointer and pick things on the screen.',
      expert: 'A mouse measures movement across a surface with an optical or laser sensor and sends the input over a cable or a wireless link.',
    },
    facts: ['The mouse sensor measures movement across a surface.', 'Mouse buttons send click events.', 'A wired mouse sends data and can draw power through its cable.'],
    types: [
      { id: 'wired', name: 'Wired', tagline: 'Connects to the computer with a cable.', description: { noob: 'A mouse on a cable. No battery to remember to charge.', expert: 'A wired mouse sends its signal over USB or another wired interface; latency depends on the device and its polling settings.' }, facts: ['A wired mouse needs no separate battery when the interface powers it.', 'The cable can limit freedom of movement.'], parameters: { 'Connection': 'cable, usually USB', 'Power': 'usually through the cable' } },
      { id: 'wireless', name: 'Wireless', tagline: 'Sends its signal without a cable, usually over Bluetooth or a USB receiver.', description: { noob: 'The mouse connects to the computer without a cable. It usually needs batteries or charging.', expert: 'A wireless mouse talks over Bluetooth or a dedicated radio receiver; it needs a power source and pairing with the computer.' }, facts: ['A wireless mouse needs batteries or a rechargeable battery.', 'The connection type depends on the model.', 'Bluetooth and a USB receiver are different ways to connect.'], parameters: { 'Connection': 'Bluetooth or a USB radio receiver', 'Power': 'batteries or a rechargeable battery' } },
    ],
  },
  Monitor: {
    title: 'Monitor',
    tagline: 'Turns the computer’s video signal into a picture you can see.',
    description: {
      noob: 'The monitor shows text, photos and videos. The graphics card sends it the video signal.',
      expert: 'A monitor takes a digital signal through a video input and drives the panel’s pixels; quality depends on the panel, resolution and refresh rate, among others.',
    },
    facts: ['The monitor shows the picture it gets from the computer.', 'Resolution is the number of pixels in the picture.', 'Refresh rate is how many times per second the picture updates.', 'The panel type affects contrast, color and viewing angles.'],
    types: [
      { id: 'ips', name: 'IPS panel', tagline: 'An LCD panel known for wide viewing angles and steady color.', description: { noob: 'The picture looks about the same even when you look at the screen from the side.', expert: 'IPS is a type of LCD with wide viewing angles and good color stability; its native contrast is usually lower than OLED’s.' }, facts: ['IPS is an LCD panel technology.', 'IPS panels usually have wide viewing angles.', 'Refresh rate depends on the specific monitor, not on IPS itself.'], parameters: { 'Technology': 'IPS LCD', 'Refresh rate': 'depends on the model; 60 Hz and 144 Hz are common' } },
      { id: 'oled', name: 'OLED panel', tagline: 'Every pixel lights itself, which gives deep blacks.', description: { noob: 'Every dot of the picture makes its own light. To show black, it can switch off.', expert: 'OLED uses self-emissive pixels, giving very high contrast and fast response; showing static elements for a long time can cause uneven wear.' }, facts: ['OLED pixels give off their own light.', 'A switched-off OLED pixel shows black.', 'Long-lasting static images can cause uneven panel wear.', 'Refresh rate depends on the specific monitor.'], parameters: { 'Technology': 'OLED', 'Contrast': 'very high, since pixels can switch off', 'Refresh rate': 'depends on the model; 60 Hz and 144 Hz are common' } },
    ],
  },
};
