export const SERVICE_DETAILS = {
  household: {
    category: "Home moves",
    kicker: "Every room, carefully planned",
    overview:
      "A household move needs a clear plan for furniture, fragile pieces, appliances, cartons, and access at both addresses. This service brings those details into one coordinated move.",
    who:
      "For families moving between homes, apartments, villas, or nearby neighborhoods who want packing, loading, transport, and unloading handled as one planned service.",
    problems:
      "The most common problems are rushed packing, unclear item lists, damaged fragile goods, and delays caused by lift or access restrictions. A written move plan helps address those points before moving day.",
    included: [
      "Wardrobe and furniture wrapping",
      "Fragile-item crates for glass and televisions",
      "Appliance dismantling and fitting",
      "Optional unpacking and arrangement",
    ],
    process: [
      ["Share the move", "Tell us the pickup and delivery addresses, home size, date, and access details."],
      ["Review the inventory", "Confirm the major furniture, appliances, fragile items, and packing support required."],
      ["Prepare the home", "Packing is organized by room with labels that make unloading easier."],
      ["Coordinate delivery", "Loading, transport, unloading, and agreed assembly support follow the confirmed plan."],
    ],
    advantages: [
      ["Room-by-room organization", "Labels and packing plans help belongings stay easy to identify."],
      ["Handling that matches the item", "Furniture, appliances, and fragile goods receive different preparation."],
      ["Clear move-day coordination", "Pickup, route, and delivery details are reviewed before the move."],
    ],
    related: ["packingMoving", "storage", "vehicle"],
  },
  office: {
    category: "Business moves",
    kicker: "A move designed around working hours",
    overview:
      "Office relocation is a coordinated move for desks, chairs, cabinets, IT equipment, documents, and team workstations. The plan focuses on sequence, labeling, and a practical delivery order.",
    who:
      "For small offices, growing teams, and companies changing premises while needing to limit disruption to daily work.",
    problems:
      "Unlabeled equipment, mixed inventories, missed access permissions, and unclear floor plans can slow a relocation. A department and floor-by-floor plan keeps the move organized.",
    included: [
      "Desk, chair, and cabinet moves",
      "IT equipment packing with labels",
      "Weekend or after-hours scheduling",
      "Floor-by-floor move planning",
    ],
    process: [
      ["Map the workplace", "Review office size, departments, equipment, and both locations."],
      ["Build the inventory", "List workstations, IT equipment, cabinets, and documents by area."],
      ["Sequence the move", "Agree the pickup order, access window, and delivery placement."],
      ["Reassemble the workspace", "Unload by department and support agreed workstation placement."],
    ],
    advantages: [
      ["Department-based labeling", "Equipment and furniture can be matched to its destination area."],
      ["Scheduling around operations", "Pickup windows can be planned around your working hours."],
      ["A practical delivery sequence", "Priority work areas can be positioned before less urgent items."],
    ],
    related: ["corporateShifting", "packingMoving", "storage"],
  },
  vehicle: {
    category: "Vehicle moves",
    kicker: "Road-ready transport planning",
    overview:
      "Vehicle transportation coordinates the pickup and delivery of cars and bikes with the right carrier, route, and condition check. The move is planned around the vehicle and the selected transport option.",
    who:
      "For vehicle owners relocating to another city, sending a vehicle to a family member, or moving a bike or car without driving it personally.",
    problems:
      "Vehicle moves can be complicated by the wrong carrier, incomplete pickup records, unclear handover details, and missed delivery windows. Confirming the transport plan helps reduce those gaps.",
    included: [
      "Covered car carriers",
      "Bike crating",
      "Pickup and delivery photos",
      "Transit insurance option",
    ],
    process: [
      ["Confirm the vehicle", "Share vehicle type, condition, pickup point, destination, and preferred dates."],
      ["Choose the carrier", "Review the suitable covered carrier or bike crating arrangement."],
      ["Record the handover", "Complete the pickup condition check and photographs."],
      ["Coordinate delivery", "Track the agreed transport stage and complete the delivery check."],
    ],
    advantages: [
      ["Vehicle-specific preparation", "Cars and bikes can be prepared with different transport arrangements."],
      ["Condition records", "Pickup and delivery photographs support a clear handover."],
      ["Route-aware coordination", "Pickup and delivery timing is reviewed around the selected route."],
    ],
    related: ["transitInsurance", "fullTruckLoad", "household"],
  },
  fullTruckLoad: {
    category: "Dedicated transport",
    kicker: "One route, one dedicated vehicle",
    overview:
      "A full truck load service is suited to larger consignments that need a dedicated vehicle. The truck, pickup, route, and delivery window are planned around the confirmed load.",
    who:
      "For larger household moves, commercial consignments, or combined loads that require a dedicated vehicle rather than a shared transport arrangement.",
    problems:
      "Large loads may need more careful capacity planning, loading sequence, and route coordination. Reviewing the inventory and access points before booking helps set a realistic plan.",
    included: [
      "Dedicated vehicle for your consignment",
      "Pickup and delivery scheduling",
      "Inventory and load planning",
      "Pricing confirmed after route and load review",
    ],
    process: [
      ["Define the load", "Share the inventory, route, pickup date, and delivery requirements."],
      ["Confirm capacity", "Review the load volume and suitable vehicle for the route."],
      ["Plan loading", "Arrange the loading sequence and access requirements."],
      ["Deliver the consignment", "Coordinate the route, unloading point, and agreed handover."],
    ],
    advantages: [
      ["Dedicated capacity", "The vehicle is planned for your confirmed consignment."],
      ["Load-aware planning", "Inventory and access details help shape the move arrangement."],
      ["Single-route coordination", "Pickup and delivery details remain connected to one route."],
    ],
    related: ["household", "packingMoving", "storage"],
  },
  packingMoving: {
    category: "Packing support",
    kicker: "Prepared for every kind of item",
    overview:
      "Packing and moving support organizes the preparation of belongings before transport. Materials, room labels, and handling methods are selected for the item rather than applied as a single package.",
    who:
      "For households or offices that need help with packing, labeling, loading, or unloading before a move.",
    problems:
      "Mixed item types, weak packing materials, unclear carton labels, and rushed loading can make an otherwise simple move difficult. A room and item-based packing plan creates clearer handling.",
    included: [
      "Packing plans for household items",
      "Protective materials for fragile goods",
      "Labeled cartons for easier unpacking",
      "Loading and unloading coordination",
    ],
    process: [
      ["Identify the items", "Review the rooms, fragile goods, appliances, and packing scope."],
      ["Choose the materials", "Select protective packing based on item size and handling needs."],
      ["Pack and label", "Organize cartons by room and mark contents for easier unloading."],
      ["Coordinate the move", "Support loading, transport, unloading, and agreed unpacking."],
    ],
    advantages: [
      ["Item-aware packing", "Fragile, bulky, and everyday items receive different preparation."],
      ["Room-based labels", "Cartons can be matched to the destination room."],
      ["A connected handover", "Packing, loading, and unloading are reviewed as one sequence."],
    ],
    related: ["household", "office", "storage"],
  },
  storage: {
    category: "Flexible storage",
    kicker: "A pause between two addresses",
    overview:
      "Warehousing and storage supports moves where pickup and delivery dates do not align. The service focuses on inventory, storage duration, pickup, and redelivery coordination.",
    who:
      "For households, offices, or businesses that need belongings kept between a pickup and a later delivery date.",
    problems:
      "A timing gap can leave belongings without a clear handover plan. Itemized inventory, duration, and redelivery details help keep stored goods organized.",
    included: [
      "Storage duration planned around your move",
      "Itemized inventory for stored goods",
      "Pickup and redelivery coordination",
      "Storage conditions confirmed with provider",
    ],
    process: [
      ["Confirm the timing", "Share the pickup date, expected storage duration, and redelivery plan."],
      ["Inventory the goods", "Create an itemized record for belongings entering storage."],
      ["Arrange pickup", "Coordinate packing, loading, and delivery to the storage provider."],
      ["Plan redelivery", "Confirm the destination and delivery window before release."],
    ],
    advantages: [
      ["A clear inventory", "Stored belongings are recorded before pickup."],
      ["Timing flexibility", "Pickup and redelivery can be planned around a move gap."],
      ["Provider details reviewed", "Storage conditions and terms are confirmed before booking."],
    ],
    related: ["household", "fullTruckLoad", "packingMoving"],
  },
  internationalRelocation: {
    category: "Overseas moves",
    kicker: "Cross-border planning, clearly mapped",
    overview:
      "International relocation combines move planning, export packing coordination, destination requirements, and transport information for a move across borders.",
    who:
      "For families and businesses relocating overseas who need route planning and a destination-specific requirements checklist.",
    problems:
      "International moves involve changing document rules, packing expectations, customs processes, and transport lead times. Requirements should be confirmed for the destination before the move.",
    included: [
      "Move planning for international routes",
      "Export packing coordination",
      "Destination-specific document checklist",
      "Customs and transport requirements vary",
    ],
    process: [
      ["Confirm the destination", "Review the origin, destination country, route, and desired move date."],
      ["Prepare the checklist", "Identify documents, customs requirements, and destination restrictions."],
      ["Plan export packing", "Arrange packing and inventory records suitable for the route."],
      ["Coordinate onward transport", "Review handover, transit, and destination delivery arrangements."],
    ],
    advantages: [
      ["Destination-led planning", "Requirements are reviewed around the final country and city."],
      ["Document awareness", "The checklist highlights records that need confirmation."],
      ["Inventory continuity", "Packing records can support the international move sequence."],
    ],
    related: ["packingMoving", "transitInsurance", "storage"],
  },
  corporateShifting: {
    category: "Corporate relocation",
    kicker: "Business continuity in every stage",
    overview:
      "Corporate shifting coordinates the relocation of business equipment, workstations, and teams. The plan is built around departments, priorities, and operational schedules.",
    who:
      "For businesses moving offices, premises, or department work areas that need coordinated inventory and scheduling.",
    problems:
      "Corporate moves can involve many departments, priority equipment, access approvals, and tight timelines. A structured sequence helps avoid mixed inventories and unclear placement.",
    included: [
      "Move planning for business premises",
      "Workstation and equipment inventory",
      "Scheduling around business needs",
      "Department and floor-by-floor coordination",
    ],
    process: [
      ["Review the premises", "Map departments, priority areas, equipment, and both locations."],
      ["Create the inventory", "Record workstations, equipment, furniture, and documents by department."],
      ["Schedule the sequence", "Agree the move windows, access, and delivery priorities."],
      ["Re-establish the workplace", "Unload by department and support agreed placement."],
    ],
    advantages: [
      ["Department-based coordination", "Items can be assigned to a clear destination area."],
      ["Priority-aware sequencing", "Critical work areas can be planned before secondary areas."],
      ["Operational scheduling", "Move windows are reviewed around business requirements."],
    ],
    related: ["office", "storage", "packingMoving"],
  },
  transitInsurance: {
    category: "Move protection",
    kicker: "Optional cover, clearly explained",
    overview:
      "Transit insurance is an optional protection service that may be available for a move. Coverage, terms, exclusions, and claim requirements depend on the selected provider and policy.",
    who:
      "For customers who want to review optional transit cover for eligible goods and understand the policy terms before confirming the move.",
    problems:
      "Coverage is easy to misunderstand when policy terms, item declarations, exclusions, and claim procedures are not reviewed. This service is focused on clarifying those points.",
    included: [
      "Optional cover shown in the quote flow",
      "Coverage depends on the selected policy",
      "Review exclusions and claim requirements",
      "Confirm terms with your provider",
    ],
    process: [
      ["Review the move", "Identify the goods, route, transport method, and likely coverage need."],
      ["Check policy options", "Review the available cover, terms, and exclusions."],
      ["Declare the items", "Confirm the item details required by the selected policy."],
      ["Confirm before booking", "Understand the claim process and policy terms before moving."],
    ],
    advantages: [
      ["Terms before booking", "Coverage details are reviewed before a decision is made."],
      ["Clear item declaration", "The goods and transport route can be matched to policy information."],
      ["No assumed guarantees", "Availability, exclusions, and claims remain provider-dependent."],
    ],
    related: ["vehicle", "internationalRelocation", "household"],
  },
};

