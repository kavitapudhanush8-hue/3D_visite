import json
from sqlalchemy.orm import Session

from ..models.db_models import (
    Assembly,
    AssemblyStep,
    Component,
    ComponentAsset,
    ComponentRelationship,
    ComponentSpecification,
    Document,
    DocumentChunk,
    Reference,
    Vehicle,
    VehicleAsset,
    VehicleSpecification,
    VehicleVariant,
)


def _unavailable_specs(vehicle_type: str, fuel_type: str) -> dict:
    return {
        "basic": {
            "vehicleType": vehicle_type,
            "country": "Unavailable (OEM source required)",
        },
        "powertrain": {
            "engineType": "Unavailable (OEM source required)",
            "displacementCc": "Unavailable",
            "cylinders": "Unavailable",
            "valves": "Unavailable",
            "cooling": "Unavailable",
            "fuelInjection": "Unavailable",
            "batteryCapacity": "Unavailable",
            "motorType": "Unavailable",
        },
        "performance": {
            "maxPower": "Unavailable",
            "maxTorque": "Unavailable",
            "topSpeed": "Unavailable",
            "acceleration": "Unavailable",
            "efficiency": "Unavailable",
            "range": "Unavailable",
        },
        "transmission": {
            "transmissionType": "Unavailable",
            "gears": "Unavailable",
            "clutchType": "Unavailable",
            "driveType": "Unavailable",
        },
        "fuelEnergy": {
            "fuelType": fuel_type,
            "tankCapacity": "Unavailable",
            "batteryCapacity": "Unavailable",
            "chargingType": "Unavailable",
            "chargingTime": "Unavailable",
        },
        "dimensionsWeight": {
            "length": "Unavailable",
            "width": "Unavailable",
            "height": "Unavailable",
            "wheelbase": "Unavailable",
            "groundClearance": "Unavailable",
            "seatHeight": "Unavailable",
            "kerbWeight": "Unavailable",
            "grossWeight": "Unavailable",
        },
    }


def _moto_prototype_specs() -> dict:
    return {
        "basic": {"vehicleType": "Sportbike Concept", "country": "Illustrative Reference"},
        "powertrain": {
            "engineType": "Conceptual Single/Inline Block (illustrative)",
            "displacementCc": "Unavailable (illustrative)",
            "cylinders": "Illustrative concept",
            "valves": "Unavailable",
            "cooling": "Air/liquid conceptual radiator",
            "fuelInjection": "Unavailable",
            "batteryCapacity": "N/A",
            "motorType": "N/A",
        },
        "performance": {
            "maxPower": "Unavailable (illustrative)",
            "maxTorque": "Unavailable (illustrative)",
            "topSpeed": "Unavailable",
            "acceleration": "Unavailable",
            "efficiency": "Unavailable",
            "range": "Unavailable",
        },
        "transmission": {
            "transmissionType": "Conceptual chain drive layout",
            "gears": "Unavailable",
            "clutchType": "Unavailable",
            "driveType": "Rear wheel chain (illustrative)",
        },
        "fuelEnergy": {
            "fuelType": "Petrol (conceptual)",
            "tankCapacity": "Unavailable (illustrative)",
            "batteryCapacity": "N/A",
            "chargingType": "N/A",
            "chargingTime": "N/A",
        },
        "dimensionsWeight": {
            "length": "Unavailable (illustrative 1:1 scale)",
            "width": "Unavailable",
            "height": "Unavailable",
            "wheelbase": "Unavailable",
            "groundClearance": "Unavailable",
            "seatHeight": "Unavailable",
            "kerbWeight": "Unavailable",
            "grossWeight": "Unavailable",
        },
    }


def _car_prototype_specs() -> dict:
    return {
        "basic": {"vehicleType": "GT Fastback EV Concept", "country": "Illustrative Reference"},
        "powertrain": {
            "engineType": "Dual e-axle concept (illustrative)",
            "displacementCc": "N/A (Electric)",
            "cylinders": "N/A",
            "valves": "N/A",
            "cooling": "Unavailable",
            "fuelInjection": "N/A",
            "batteryCapacity": "Unavailable (illustrative underfloor tray)",
            "motorType": "Front & rear drive units (illustrative)",
        },
        "performance": {
            "maxPower": "Unavailable (illustrative)",
            "maxTorque": "Unavailable (illustrative)",
            "topSpeed": "Unavailable",
            "acceleration": "Unavailable",
            "efficiency": "Unavailable",
            "range": "Unavailable",
        },
        "transmission": {
            "transmissionType": "Single-speed reduction concept",
            "gears": "1 (illustrative)",
            "clutchType": "N/A",
            "driveType": "Dual-motor AWD (illustrative)",
        },
        "fuelEnergy": {
            "fuelType": "Electric",
            "tankCapacity": "N/A",
            "batteryCapacity": "Unavailable (illustrative)",
            "chargingType": "Unavailable",
            "chargingTime": "Unavailable",
        },
        "dimensionsWeight": {
            "length": "Unavailable (illustrative 1:1 scale)",
            "width": "Unavailable",
            "height": "Unavailable",
            "wheelbase": "Unavailable",
            "groundClearance": "Unavailable",
            "seatHeight": "N/A",
            "kerbWeight": "Unavailable",
            "grossWeight": "Unavailable",
        },
    }


def _upsert_vehicle_normalized_records(
    db: Session,
    vehicle: Vehicle,
    specs_dict: dict,
    assemblies_data: list[tuple[str, str, str | None, int, str]],
    parts_data: list[dict],
    ref_title: str,
    ref_section: str,
) -> None:
    if db.query(VehicleVariant).filter(VehicleVariant.vehicle_id == vehicle.id).count() == 0:
        db.add(
            VehicleVariant(
                vehicle_id=vehicle.id,
                variant_name=vehicle.variant or "Standard",
                year=vehicle.year,
                fuel_type=vehicle.fuel_type,
                transmission=specs_dict.get("transmission", {}).get("transmissionType"),
                is_default=True,
            )
        )

    if db.query(Reference).filter(Reference.vehicle_id == vehicle.id).count() == 0:
        ref = Reference(
            vehicle_id=vehicle.id,
            title=ref_title,
            section=ref_section,
            publisher="Vehicle X-Ray Educational Lab",
            source_type="illustrative" if vehicle.accuracy == "illustrative" else "catalog_placeholder",
            verified=False,
        )
        db.add(ref)
        db.flush()
    else:
        ref = db.query(Reference).filter(Reference.vehicle_id == vehicle.id).first()

    if db.query(VehicleSpecification).filter(VehicleSpecification.vehicle_id == vehicle.id).count() == 0:
        for section_name, section_map in specs_dict.items():
            if isinstance(section_map, dict):
                for s_key, s_val in section_map.items():
                    db.add(
                        VehicleSpecification(
                            vehicle_id=vehicle.id,
                            section=section_name,
                            spec_key=s_key,
                            label=s_key,
                            value=str(s_val),
                            accuracy=vehicle.accuracy,
                            reference_id=ref.id if ref else None,
                        )
                    )

    if db.query(VehicleAsset).filter(VehicleAsset.vehicle_id == vehicle.id).count() == 0 and vehicle.model_available:
        db.add(
            VehicleAsset(
                vehicle_id=vehicle.id,
                asset_type="3d_model",
                file_format=vehicle.asset_format,
                file_url=vehicle.asset_url or f"procedural://{vehicle.id}",
                validation_status="validated",
                notes="Conceptual procedural Three.js assembly",
            )
        )

    assembly_map: dict[str, Assembly] = {}
    existing_assemblies = db.query(Assembly).filter(Assembly.vehicle_id == vehicle.id).all()
    for a in existing_assemblies:
        assembly_map[a.assembly_key] = a

    for a_key, a_name, parent_key, sort_order, a_desc in assemblies_data:
        if a_key not in assembly_map:
            asm = Assembly(
                vehicle_id=vehicle.id,
                assembly_key=a_key,
                name=a_name,
                parent_assembly_key=parent_key,
                sort_order=sort_order,
                description=a_desc,
            )
            db.add(asm)
            db.flush()
            assembly_map[a_key] = asm

    existing_parts = {
        c.part_key: c for c in db.query(Component).filter(Component.vehicle_id == vehicle.id).all()
    }

    for p in parts_data:
        asm_obj = assembly_map.get(p["group"])
        if p["key"] not in existing_parts:
            comp = Component(
                vehicle_id=vehicle.id,
                assembly_id=asm_obj.id if asm_obj else None,
                part_key=p["key"],
                name=p["name"],
                group_name=p["group"],
                kind=p["kind"],
                parent_part_key=p["parent"],
                mesh_names_json=json.dumps([p["key"]]),
                description=p["desc"],
                primary_function=p["func"],
                working_principle=p["principle"],
                physical_position=p["position"],
                maintenance_info=p["maintenance"],
                common_failures=p["failures"],
                safety_precautions=p["safety"],
                material=p["mat"],
                material_verified=False,
                accuracy="illustrative",
                explode_offset_json=json.dumps(p["offset"]),
                related_ids_json=json.dumps(p["related"]),
                specifications_json=json.dumps(
                    [{"label": "Verification", "value": "Illustrative concept", "verified": False}]
                ),
            )
            db.add(comp)
            db.flush()
            existing_parts[p["key"]] = comp
        else:
            comp = existing_parts[p["key"]]
            comp.assembly_id = asm_obj.id if asm_obj else comp.assembly_id
            if not comp.working_principle:
                comp.working_principle = p["principle"]
            if not comp.physical_position:
                comp.physical_position = p["position"]
            if comp.mesh_names_json == "[]":
                comp.mesh_names_json = json.dumps([p["key"]])
            comp.explode_offset_json = json.dumps(p["offset"])

        if db.query(ComponentAsset).filter(ComponentAsset.component_id == comp.id).count() == 0:
            db.add(
                ComponentAsset(
                    component_id=comp.id,
                    mesh_node_id=p["key"],
                    asset_url=f"procedural://{vehicle.id}#{p['key']}",
                )
            )
        if db.query(ComponentSpecification).filter(ComponentSpecification.component_id == comp.id).count() == 0:
            db.add(
                ComponentSpecification(
                    component_id=comp.id,
                    label="Verification Status",
                    value="Illustrative educational concept",
                    verified=False,
                    reference_id=ref.id if ref else None,
                )
            )

    if db.query(ComponentRelationship).filter(ComponentRelationship.vehicle_id == vehicle.id).count() == 0:
        for p in parts_data:
            for target_key in p["related"]:
                db.add(
                    ComponentRelationship(
                        vehicle_id=vehicle.id,
                        source_part_key=p["key"],
                        target_part_key=target_key,
                        relationship_type="connected_to",
                    )
                )


def seed_initial_data(db: Session) -> None:
    existing_ids = {row[0] for row in db.query(Vehicle.id).all()}

    moto_specs = _moto_prototype_specs()
    moto = db.query(Vehicle).filter(Vehicle.id == "proto-street-bike-v1").first()
    if not moto:
        moto = Vehicle(
            id="proto-street-bike-v1",
            category="motorcycle",
            sub_category="Sports bike",
            make="Illustrative",
            model="Street Motorcycle Prototype",
            year=None,
            variant="Sportbike Concept V1",
            fuel_type="Petrol",
            country="Illustrative",
            display_name="PROTOTYPE / STREET BIKE V1",
            short_description=(
                "Interactive 13-assembly conceptual sportbike with trellis frame, USD forks, "
                "swept exhaust, twin front brakes, and sculpted fairings."
            ),
            accuracy="illustrative",
            accuracy_note=(
                "Conceptual educational model built from procedural geometry. "
                "Not OEM CAD data or repair instructions."
            ),
            asset_url=None,
            asset_format="procedural",
            model_available=True,
            is_published=True,
            specs_json=json.dumps(moto_specs),
        )
        db.add(moto)
    else:
        moto.sub_category = "Sports bike"
        moto.fuel_type = "Petrol"
        moto.model_available = True
        moto.specs_json = json.dumps(moto_specs)

    car_specs = _car_prototype_specs()
    car = db.query(Vehicle).filter(Vehicle.id == "proto-ev-coupe-v1").first()
    if not car:
        car = Vehicle(
            id="proto-ev-coupe-v1",
            category="car",
            sub_category="Electric car",
            make="Illustrative",
            model="Electric Coupe Concept",
            year=None,
            variant="Dual-Motor Skateboard Chassis",
            fuel_type="Electric",
            country="Illustrative",
            display_name="PROTOTYPE / EV COUPE V1",
            short_description=(
                "Interactive 12-assembly GT fastback EV concept featuring underfloor battery tray, "
                "dual drive units, wishbone suspension, and disc brakes."
            ),
            accuracy="illustrative",
            accuracy_note=(
                "Conceptual educational 4-wheel model built from procedural geometry. "
                "Not OEM CAD data or repair instructions."
            ),
            asset_url=None,
            asset_format="procedural",
            model_available=True,
            is_published=True,
            specs_json=json.dumps(car_specs),
        )
        db.add(car)
    else:
        car.sub_category = "Electric car"
        car.fuel_type = "Electric"
        car.model_available = True
        car.specs_json = json.dumps(car_specs)

    catalog_samples = [
        ("cat-yamaha-r15-v4", "motorcycle", "Sports bike", "Yamaha", "R15 V4", 2024, "Standard", "Petrol",
         "Sample catalog entry for Yamaha R15 V4. Awaiting licensed GLB model and verified OEM specifications."),
        ("cat-re-classic-350", "motorcycle", "Cruiser", "Royal Enfield", "Classic 350", 2024, "Signals / Dual-Channel", "Petrol",
         "Sample catalog entry for Royal Enfield Classic 350. Awaiting licensed GLB model and verified OEM specifications."),
        ("cat-suzuki-gsx-s1000", "motorcycle", "Naked bike", "Suzuki", "GSX-S1000", 2024, "Standard", "Petrol",
         "Sample catalog entry for Suzuki GSX-S1000. Awaiting licensed GLB model and verified OEM specifications."),
        ("cat-honda-activa", "motorcycle", "Scooter", "Honda", "Activa", 2024, "6G Standard", "Petrol",
         "Sample catalog entry for Honda Activa. Awaiting licensed GLB model and verified OEM specifications."),
        ("cat-tata-nexon", "car", "SUV", "Tata", "Nexon", 2024, "Catalog Placeholder", "Petrol",
         "Sample catalog entry for Tata Nexon. Awaiting licensed GLB model and verified OEM specifications."),
        ("cat-hyundai-creta", "car", "SUV", "Hyundai", "Creta", 2024, "Catalog Placeholder", "Petrol",
         "Sample catalog entry for Hyundai Creta. Awaiting licensed GLB model and verified OEM specifications."),
        ("cat-mahindra-thar", "car", "SUV", "Mahindra", "Thar", 2024, "4x4 Catalog Placeholder", "Diesel",
         "Sample catalog entry for Mahindra Thar. Awaiting licensed GLB model and verified OEM specifications."),
        ("cat-tesla-model-3", "car", "Electric car", "Tesla", "Model 3", 2024, "Catalog Placeholder", "Electric",
         "Sample catalog entry for Tesla Model 3. Awaiting licensed GLB model and verified OEM specifications."),
    ]

    for vid, cat, sub_cat, make, model, year, variant, fuel, desc in catalog_samples:
        if vid not in existing_ids:
            v_obj = Vehicle(
                id=vid,
                category=cat,
                sub_category=sub_cat,
                make=make,
                model=model,
                year=year,
                variant=variant,
                fuel_type=fuel,
                country="Unavailable (OEM source required)",
                display_name=f"{make.upper()} / {model.upper()}",
                short_description=desc,
                accuracy="unavailable",
                accuracy_note=(
                    "Sample catalog entry only. No verified 3D CAD/GLB model or OEM technical "
                    "documentation has been attached yet."
                ),
                asset_url=None,
                asset_format="unavailable",
                model_available=False,
                is_published=True,
                specs_json=json.dumps(_unavailable_specs(sub_cat, fuel)),
            )
            db.add(v_obj)
            db.flush()
            _upsert_vehicle_normalized_records(
                db,
                v_obj,
                _unavailable_specs(sub_cat, fuel),
                [],
                [],
                f"{make} {model} Placeholder Record",
                "Catalog Entry",
            )

    db.flush()

    moto_assemblies = [
        ("Structure", "Structure", None, 1, "Main frame and swingarm structural backbone."),
        ("Running gear", "Running gear", "Structure", 2, "Wheels, tyres, and hydraulic braking system."),
        ("Powertrain", "Powertrain", "Structure", 3, "Conceptual engine block and exhaust system."),
        ("Body panels", "Body panels", "Structure", 4, "Fuel tank, fairings, and rider saddle."),
        ("Suspension", "Suspension", "Structure", 5, "Inverted front fork and rear monoshock."),
        ("Controls", "Controls", "Suspension", 6, "Clip-on handlebars and cockpit controls."),
        ("Electrical", "Electrical", "Suspension", 7, "Front LED cowl lighting assembly."),
    ]

    moto_parts = [
        {"key": "frame", "name": "Main frame", "group": "Structure", "kind": "frame", "parent": None,
         "desc": "Tubular chassis structure connecting major assemblies.",
         "func": "Carries rider and component loads while maintaining overall vehicle geometry.",
         "principle": "Distributes torsional, braking, and suspension forces across welded trellis spars.",
         "position": "Central spine extending from steering head to swingarm pivot.",
         "maintenance": "Unavailable (OEM service manual required for crack/alignment inspection intervals).",
         "failures": "Unavailable (OEM service manual required).",
         "safety": "Never drill or weld structural chassis tubes without certified engineering guidance.",
         "mat": "Steel (illustrative)", "offset": [0, 0, -0.25], "related": ["fork", "swingarm", "engine", "tank", "seat"]},
        {"key": "swingarm", "name": "Swingarm", "group": "Structure", "kind": "frame", "parent": "frame",
         "desc": "Rear wheel support arm pivoting from the chassis.",
         "func": "Locates the rear wheel and works with the rear suspension.",
         "principle": "Pivots vertically around the frame axle while resisting chain tension and lateral cornering loads.",
         "position": "Rear lower chassis extending to the rear wheel axle.",
         "maintenance": "Unavailable (OEM service manual required).", "failures": "Pivot bearing play or misalignment (illustrative educational note).",
         "safety": "Verify rear axle alignment and fastener checks per OEM manual before riding.",
         "mat": "Alloy (illustrative)", "offset": [-1, -0.25, 0], "related": ["frame", "rearWheel", "rearSuspension"]},
        {"key": "frontWheel", "name": "Front wheel", "group": "Running gear", "kind": "wheel", "parent": "fork",
         "desc": "Front wheel assembly with tyre, rim and hub.",
         "func": "Supports the front of the motorcycle and provides steering-direction contact with the road.",
         "principle": "Rotates on sealed hub bearings around the front fork axle while transmitting braking and steering grip.",
         "position": "Mounted between lower front fork legs.",
         "maintenance": "Unavailable (refer to OEM tyre pressure & tread limits).", "failures": "Tyre wear, rim dent, or hub bearing wear (illustrative educational note).",
         "safety": "Inspect tyre condition and pressure per OEM placard.",
         "mat": "Rubber / alloy (illustrative)", "offset": [0.9, 0.1, 0], "related": ["fork", "brakingSystem"]},
        {"key": "rearWheel", "name": "Rear wheel", "group": "Running gear", "kind": "wheel", "parent": "swingarm",
         "desc": "Rear wheel assembly connected to the swingarm.",
         "func": "Transfers drive force to the road and supports the rear of the motorcycle.",
         "principle": "Receives torque via sprocket/hub drive and converts rotation into forward traction.",
         "position": "Mounted in rear swingarm axle dropouts.",
         "maintenance": "Unavailable (OEM manual required).", "failures": "Uneven tyre wear or bearing play (illustrative educational note).",
         "safety": "Ensure rear axle nut and chain adjusters meet OEM specs.",
         "mat": "Rubber / alloy (illustrative)", "offset": [-1, 0.1, 0], "related": ["swingarm", "brakingSystem", "rearSuspension"]},
        {"key": "brakingSystem", "name": "Braking system", "group": "Running gear", "kind": "braking", "parent": "fork",
         "desc": "Front and rear hydraulic disc rotors and brake calipers (illustrative).",
         "func": "Converts kinetic energy into thermal energy via friction to decelerate the motorcycle.",
         "principle": "Hydraulic fluid pressurizes caliper pistons, clamping friction pads onto rotating steel discs.",
         "position": "Twin front discs at front hub and single rear disc at rear hub.",
         "maintenance": "Unavailable (OEM manual required for pad thickness & fluid interval).",
         "failures": "Pad glazing, rotor warping, or hydraulic air ingress (illustrative educational note).",
         "safety": "Braking systems are safety-critical; rely strictly on OEM specifications and qualified technicians.",
         "mat": "Stainless steel rotor / alloy caliper (illustrative)", "offset": [0.65, -0.15, 0.45], "related": ["frontWheel", "rearWheel", "fork", "handlebar"]},
        {"key": "engine", "name": "Engine block", "group": "Powertrain", "kind": "engine", "parent": "frame",
         "desc": "Conceptual single/multi-cylinder sport engine with radiator.",
         "func": "Converts fuel energy into mechanical power. Internal moving parts are not modelled.",
         "principle": "Four-stroke combustion cycle drives reciprocating pistons to turn the crankshaft (conceptual overview).",
         "position": "Suspended inside the central frame cradle beneath the fuel tank.",
         "maintenance": "Unavailable (OEM service manual required).", "failures": "Unavailable (OEM service manual required).",
         "safety": "Allow engine and cooling system to cool fully before any physical inspection.",
         "mat": "Aluminium (illustrative)", "offset": [0, -0.8, 0.5], "related": ["frame", "exhaust", "tank"]},
        {"key": "exhaust", "name": "Exhaust system", "group": "Powertrain", "kind": "engine", "parent": "engine",
         "desc": "Swept exhaust header and angled sport silencer assembly.",
         "func": "Routes exhaust gases away from the engine and reduces acoustic noise.",
         "principle": "Routes high-temperature exhaust pulses through tuned header pipes and baffled silencer chambers.",
         "position": "From front cylinder exhaust ports beneath engine to right rear silencer.",
         "maintenance": "Unavailable (OEM manual required).", "failures": "Gasket leaks or corrosion (illustrative educational note).",
         "safety": "Exhaust surfaces reach extreme temperatures during operation.",
         "mat": "Metal (illustrative)", "offset": [0.6, -0.45, 0.7], "related": ["engine", "frame"]},
        {"key": "tank", "name": "Fuel tank", "group": "Body panels", "kind": "body", "parent": "frame",
         "desc": "Sculpted fuel tank shell and side fairing panels above the engine.",
         "func": "Stores fuel for the engine. This model shows the external tank shape only.",
         "principle": "Holds fuel safely while providing ergonomic knee grip surfaces for the rider.",
         "position": "Mounted atop the upper frame rails forward of the rider seat.",
         "maintenance": "Unavailable (OEM manual required).", "failures": "Unavailable (OEM manual required).",
         "safety": "Keep fuel containers away from sparks and open flames.",
         "mat": "Painted metal (illustrative)", "offset": [0, 1.05, 0], "related": ["frame", "engine", "seat"]},
        {"key": "seat", "name": "Rider seat", "group": "Body panels", "kind": "body", "parent": "frame",
         "desc": "Stepped sport rider saddle and sculpted tail cowl.",
         "func": "Provides the rider with a supported seating position.",
         "principle": "Supports rider mass on subframe rails and aids weight distribution during braking/cornering.",
         "position": "Mounted over rear subframe behind fuel tank.",
         "maintenance": "Unavailable.", "failures": "Upholstery wear or latch looseness (illustrative).",
         "safety": "Confirm seat latch is locked before riding.",
         "mat": "Foam / upholstery (illustrative)", "offset": [-0.25, 1, 0], "related": ["frame", "tank"]},
        {"key": "fork", "name": "Front fork", "group": "Suspension", "kind": "suspension", "parent": "frame",
         "desc": "Inverted USD front fork legs, triple clamps, and front fender.",
         "func": "Connects the front wheel to the chassis and absorbs road bumps while steering.",
         "principle": "Telescopic tubes compress internal springs and hydraulic oil damping circuits over road irregularities.",
         "position": "Clamped into the steering head tube extending to the front axle.",
         "maintenance": "Unavailable (OEM manual required for fork oil & seal intervals).",
         "failures": "Fork seal oil leaks (illustrative educational note).",
         "safety": "Fork seal leaks can contaminate front brake discs; inspect promptly.",
         "mat": "Steel / aluminium (illustrative)", "offset": [0.7, 0.2, 0], "related": ["frame", "frontWheel", "handlebar", "headlight", "brakingSystem"]},
        {"key": "rearSuspension", "name": "Rear suspension", "group": "Suspension", "kind": "suspension", "parent": "swingarm",
         "desc": "Central coil-over monoshock absorber between frame and swingarm.",
         "func": "Controls rear-wheel vertical travel and helps maintain tyre contact.",
         "principle": "Helical coil spring supports static/dynamic load while internal damper controls rebound and compression.",
         "position": "Mounted between upper frame crossmember and swingarm linkage.",
         "maintenance": "Unavailable (OEM manual required).", "failures": "Damper seal wear (illustrative educational note).",
         "safety": "High-pressure shock springs require specialized tools to disassemble.",
         "mat": "Steel / alloy (illustrative)", "offset": [-0.5, 0.5, 0], "related": ["frame", "swingarm", "rearWheel"]},
        {"key": "handlebar", "name": "Handlebar", "group": "Controls", "kind": "control", "parent": "fork",
         "desc": "Sport clip-on handlebars with grips, levers, mirrors, and TFT dash.",
         "func": "Allows the rider to steer the front assembly and operate hand controls.",
         "principle": "Applies steering torque directly to the upper fork triple clamp.",
         "position": "Mounted atop upper fork tubes behind the front cowl.",
         "maintenance": "Unavailable (OEM manual required).", "failures": "Bent bars or loose clamp fasteners (illustrative).",
         "safety": "Verify full lock-to-lock steering clearance without cable binding.",
         "mat": "Metal / rubber (illustrative)", "offset": [0.4, 0.8, 0], "related": ["fork", "headlight", "brakingSystem"]},
        {"key": "headlight", "name": "Headlight", "group": "Electrical", "kind": "electrical", "parent": "fork",
         "desc": "Twin-LED front fairing cowl and aerodynamic windscreen.",
         "func": "Illuminates the road ahead and improves motorcycle visibility.",
         "principle": "Focuses LED emitter beams through front optical reflectors/lenses.",
         "position": "Front upper fairing ahead of steering head and handlebar.",
         "maintenance": "Unavailable (OEM manual required).", "failures": "Lens hazing or LED driver fault (illustrative).",
         "safety": "Ensure headlight aim avoids blinding oncoming traffic.",
         "mat": "Polycarbonate lens / housing (illustrative)", "offset": [0.8, 0.7, 0], "related": ["fork", "handlebar"]},
    ]

    _upsert_vehicle_normalized_records(
        db,
        moto,
        moto_specs,
        moto_assemblies,
        moto_parts,
        "MotoX-Ray Procedural Reference Model",
        "Educational Architecture Overview",
    )

    car_assemblies = [
        ("Structure", "Structure", None, 1, "Skateboard chassis structural platform."),
        ("Powertrain", "Powertrain", "Structure", 2, "Underfloor battery pack and dual electric drive units."),
        ("Running gear", "Running gear", "Structure", 3, "Four wheels, tyres, and ventilated disc brakes."),
        ("Suspension", "Suspension", "Structure", 4, "Front wishbone and rear multi-link suspension."),
        ("Controls", "Controls", "Structure", 5, "Steering rack, column, and cockpit steering wheel."),
        ("Body panels", "Body panels", "Structure", 6, "Fastback aerodynamic body shell and glass canopy."),
        ("Electrical", "Electrical", "Body panels", 7, "Front DRL blades and rear LED light bar."),
    ]

    car_parts = [
        {"key": "chassis", "name": "Skateboard chassis", "group": "Structure", "kind": "frame", "parent": None,
         "desc": "Flat floorpan structural frame carrying battery pack and subframes.",
         "func": "Provides torsional rigidity and crash load paths.",
         "principle": "Integrates side rocker rails and crossmembers around an underfloor battery bay.",
         "position": "Lower vehicle platform spanning front to rear subframes.",
         "maintenance": "Unavailable (OEM manual required).", "failures": "Unavailable (OEM manual required).",
         "safety": "Lift only at OEM-designated jack points to protect underfloor battery rails.",
         "mat": "Aluminium / steel (illustrative)", "offset": [0, -0.35, 0], "related": ["batteryPack", "frontDrive", "rearDrive", "bodyShell"]},
        {"key": "batteryPack", "name": "Battery pack enclosure", "group": "Powertrain", "kind": "engine", "parent": "chassis",
         "desc": "Underfloor high-voltage traction battery housing (conceptual block).",
         "func": "Stores electrical energy for traction motors while lowering center of gravity.",
         "principle": "Supplies DC power through high-voltage busbars to front and rear inverters.",
         "position": "Mounted flat beneath the passenger floorpan between axles.",
         "maintenance": "Unavailable (OEM manual required).", "failures": "Unavailable (OEM manual required).",
         "safety": "High-voltage EV systems must only be serviced by certified high-voltage technicians.",
         "mat": "Sealed alloy tray (illustrative)", "offset": [0, -0.75, 0], "related": ["chassis", "frontDrive", "rearDrive"]},
        {"key": "frontDrive", "name": "Front drive unit", "group": "Powertrain", "kind": "engine", "parent": "chassis",
         "desc": "Front axle electric motor and reduction gearbox housing.",
         "func": "Delivers front-axle propulsion and regenerative braking.",
         "principle": "Converts three-phase AC from inverter into electromagnetic rotor torque.",
         "position": "Centered between front suspension towers.",
         "maintenance": "Unavailable (OEM manual required).", "failures": "Unavailable (OEM manual required).",
         "safety": "High-voltage disconnect procedures are mandatory before servicing drive units.",
         "mat": "Cast aluminium (illustrative)", "offset": [0.65, -0.25, 0], "related": ["batteryPack", "frontWheels", "steeringRack"]},
        {"key": "rearDrive", "name": "Rear drive unit", "group": "Powertrain", "kind": "engine", "parent": "chassis",
         "desc": "Rear axle electric motor and inverter assembly.",
         "func": "Provides primary rear traction torque.",
         "principle": "Drives rear half-shafts through single-speed helical reduction gearing.",
         "position": "Centered within rear subframe.",
         "maintenance": "Unavailable (OEM manual required).", "failures": "Unavailable (OEM manual required).",
         "safety": "Follow OEM high-voltage isolation procedures.",
         "mat": "Cast aluminium (illustrative)", "offset": [-0.65, -0.25, 0], "related": ["batteryPack", "rearWheels"]},
        {"key": "frontWheels", "name": "Front wheel pair", "group": "Running gear", "kind": "wheel", "parent": "frontSuspension",
         "desc": "Left and right front wheels with directional tyres.",
         "func": "Transfers steering inputs and front braking/drive loads to road.",
         "principle": "Steered hub carriers rotate on knuckles while tyres maintain road friction.",
         "position": "Front axle corners.",
         "maintenance": "Unavailable (OEM manual required).", "failures": "Alignment wear or imbalance (illustrative).",
         "safety": "Check wheel lug torque and tyre tread per OEM specifications.",
         "mat": "Rubber / alloy (illustrative)", "offset": [0.4, 0, 0.8], "related": ["frontSuspension", "brakingSystem"]},
        {"key": "rearWheels", "name": "Rear wheel pair", "group": "Running gear", "kind": "wheel", "parent": "rearSuspension",
         "desc": "Left and right rear wheels.",
         "func": "Supports rear axle mass and transmits rear propulsion torque.",
         "principle": "Driven by rear axle half-shafts within multi-link hub carriers.",
         "position": "Rear axle corners.",
         "maintenance": "Unavailable (OEM manual required).", "failures": "Unavailable.",
         "safety": "Follow OEM tyre rotation and inflation guidance.",
         "mat": "Rubber / alloy (illustrative)", "offset": [-0.4, 0, 0.8], "related": ["rearSuspension", "brakingSystem"]},
        {"key": "frontSuspension", "name": "Front suspension arms", "group": "Suspension", "kind": "suspension", "parent": "chassis",
         "desc": "Conceptual front wishbones and strut towers.",
         "func": "Controls front wheel camber and isolates road bumps.",
         "principle": "Articulated control arms guide wheel travel vertically while dampers absorb energy.",
         "position": "Front left and right subframe mounts.",
         "maintenance": "Unavailable (OEM manual required).", "failures": "Bushing wear or alignment drift (illustrative).",
         "safety": "Compressed suspension springs store hazardous energy.",
         "mat": "Forged alloy (illustrative)", "offset": [0.7, 0.15, 0.4], "related": ["chassis", "frontWheels", "steeringRack"]},
        {"key": "rearSuspension", "name": "Rear suspension links", "group": "Suspension", "kind": "suspension", "parent": "chassis",
         "desc": "Conceptual rear multi-link suspension cradle.",
         "func": "Maintains rear wheel alignment under acceleration and cornering.",
         "principle": "Multiple lateral and trailing links control toe and camber throughout suspension travel.",
         "position": "Rear left and right subframe mounts.",
         "maintenance": "Unavailable (OEM manual required).", "failures": "Unavailable.",
         "safety": "Inspect after major pothole or curb impacts.",
         "mat": "Steel / alloy (illustrative)", "offset": [-0.7, 0.15, 0.4], "related": ["chassis", "rearWheels", "rearDrive"]},
        {"key": "brakingSystem", "name": "Four-wheel disc brakes", "group": "Running gear", "kind": "braking", "parent": "chassis",
         "desc": "Ventilated disc rotors and calipers at all four corners (illustrative).",
         "func": "Provides hydraulic friction braking supplementing regeneration.",
         "principle": "Hydraulic calipers clamp ventilated brake discs to bring vehicle to a full stop.",
         "position": "Inside all four wheel hubs.",
         "maintenance": "Unavailable (OEM manual required).", "failures": "Rotor corrosion from infrequent friction use on EVs (illustrative).",
         "safety": "Safety-critical assembly; inspect per OEM schedule.",
         "mat": "Cast iron / alloy (illustrative)", "offset": [0, 0.1, 1.05], "related": ["frontWheels", "rearWheels"]},
        {"key": "steeringRack", "name": "Steering column & wheel", "group": "Controls", "kind": "control", "parent": "chassis",
         "desc": "Steering rack, column shaft, and cockpit steering wheel.",
         "func": "Translates driver steering angle into front wheel turn.",
         "principle": "Electric power-assisted pinion translates rotational column input into linear tie-rod motion.",
         "position": "Between front suspension knuckles and driver cockpit.",
         "maintenance": "Unavailable (OEM manual required).", "failures": "Tie-rod play (illustrative).",
         "safety": "Never ignore steering pull or warning indicators.",
         "mat": "Steel / composite (illustrative)", "offset": [0.35, 0.65, 0], "related": ["frontSuspension", "frontWheels"]},
        {"key": "bodyShell", "name": "Aerodynamic body shell", "group": "Body panels", "kind": "body", "parent": "chassis",
         "desc": "Fastback coupe body panels, aero splitter, and glass canopy.",
         "func": "Shapes aerodynamic airflow and protects cabin occupants.",
         "principle": "Smooth fastback roofline minimizes drag and channels cooling air over lower intakes.",
         "position": "Outer shell enclosing chassis and cabin.",
         "maintenance": "Unavailable.", "failures": "Panel or seal wear.",
         "safety": "Body panels are not structural crash cells; inspect frame rails separately.",
         "mat": "Composite / aluminium panels (illustrative)", "offset": [0, 1.15, 0], "related": ["chassis", "headlightCluster"]},
        {"key": "headlightCluster", "name": "LED lighting bars", "group": "Electrical", "kind": "electrical", "parent": "bodyShell",
         "desc": "Front DRL light blades and full-width rear tail light bar.",
         "func": "Provides forward road illumination and rear signaling.",
         "principle": "Solid-state LED arrays modulated by vehicle body control modules.",
         "position": "Front fascia and rear tail fascia.",
         "maintenance": "Unavailable.", "failures": "Moisture ingress or LED module fault (illustrative).",
         "safety": "Confirm all exterior lights function prior to night driving.",
         "mat": "Polycarbonate / LED (illustrative)", "offset": [0.85, 0.5, 0], "related": ["bodyShell"]},
    ]

    _upsert_vehicle_normalized_records(
        db,
        car,
        car_specs,
        car_assemblies,
        car_parts,
        "MotoX-Ray Procedural Car Chassis Reference",
        "Conceptual EV Packaging Layout",
    )

    if db.query(Document).filter(Document.id == "src-conceptual-moto").count() == 0:
        moto_doc = Document(
            id="src-conceptual-moto",
            vehicle_id=moto.id,
            title="MotoX-Ray Procedural Reference Model",
            section="Educational Architecture Overview",
            source_type="educational_reference",
            verified=False,
        )
        db.add(moto_doc)
        db.flush()
        for p in moto_parts:
            parent_text = (
                f"It mounts to parent assembly '{p['parent']}'."
                if p["parent"]
                else "It acts as the primary structural datum."
            )
            rel_text = ", ".join(p["related"])
            db.add(
                DocumentChunk(
                    document_id=moto_doc.id,
                    vehicle_id=moto.id,
                    part_key=p["key"],
                    page=1,
                    content=(
                        f"{p['name']} ({p['group']}): {p['desc']} Primary function: {p['func']} "
                        f"Working principle: {p['principle']} {parent_text} "
                        f"Connected/related components include: {rel_text}. "
                        f"Illustrative material: {p['mat']}. Specific OEM torque, clearance, and capacity values are unavailable."
                    ),
                )
            )

    if db.query(Document).filter(Document.id == "src-conceptual-car").count() == 0:
        car_doc = Document(
            id="src-conceptual-car",
            vehicle_id=car.id,
            title="MotoX-Ray Procedural Car Chassis Reference",
            section="Conceptual EV Packaging Layout",
            source_type="educational_reference",
            verified=False,
        )
        db.add(car_doc)
        db.flush()
        for p in car_parts:
            parent_text = (
                f"It mounts to parent assembly '{p['parent']}'."
                if p["parent"]
                else "It acts as the primary structural datum."
            )
            rel_text = ", ".join(p["related"])
            db.add(
                DocumentChunk(
                    document_id=car_doc.id,
                    vehicle_id=car.id,
                    part_key=p["key"],
                    page=1,
                    content=(
                        f"{p['name']} ({p['group']}): {p['desc']} Primary function: {p['func']} "
                        f"Working principle: {p['principle']} {parent_text} "
                        f"Connected/related components include: {rel_text}. "
                        f"Illustrative material: {p['mat']}. Specific OEM torque, voltage, and capacity values are unavailable."
                    ),
                )
            )

    if db.query(AssemblyStep).filter(AssemblyStep.vehicle_id == moto.id).count() == 0:
        db.add(
            AssemblyStep(
                vehicle_id=moto.id,
                step_number=1,
                part_key="frame",
                title="Establish Main Frame Datum",
                description="Position main tubular frame as structural reference.",
                parent_part_key=None,
                verified=False,
            )
        )

    db.commit()
