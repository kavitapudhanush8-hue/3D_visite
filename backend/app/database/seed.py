import json
from sqlalchemy.orm import Session

from ..models.db_models import AssemblyStep, Component, Document, DocumentChunk, Vehicle


def seed_initial_data(db: Session) -> None:
    if db.query(Vehicle).first():
        return

    moto = Vehicle(
        id="proto-street-bike-v1",
        category="motorcycle",
        make="Illustrative",
        model="Street Motorcycle Prototype",
        year=None,
        variant="Single-Cylinder Conceptual",
        display_name="PROTOTYPE / STREET BIKE V1",
        accuracy="illustrative",
        accuracy_note=(
            "Conceptual educational model built from procedural geometry. "
            "Not OEM CAD data or repair instructions."
        ),
        asset_url=None,
        asset_format="procedural",
    )

    car = Vehicle(
        id="proto-ev-coupe-v1",
        category="car",
        make="Illustrative",
        model="Electric Coupe Concept",
        year=None,
        variant="Dual-Motor Skateboard Chassis",
        display_name="PROTOTYPE / EV COUPE V1",
        accuracy="illustrative",
        accuracy_note=(
            "Conceptual educational 4-wheel model built from procedural geometry. "
            "Not OEM CAD data or repair instructions."
        ),
        asset_url=None,
        asset_format="procedural",
    )

    db.add_all([moto, car])
    db.flush()

    moto_parts = [
        ("frame", "Main frame", "Structure", "frame", None,
         "Tubular chassis structure connecting major assemblies.",
         "Carries rider and component loads while maintaining overall vehicle geometry.",
         "Steel (illustrative)", ["fork", "swingarm", "engine", "tank", "seat"]),
        ("swingarm", "Swingarm", "Structure", "frame", "frame",
         "Rear wheel support arm pivoting from the chassis.",
         "Locates the rear wheel and works with the rear suspension.",
         "Alloy (illustrative)", ["frame", "rearWheel", "rearSuspension"]),
        ("frontWheel", "Front wheel", "Running gear", "wheel", "fork",
         "Front wheel assembly with tyre, rim and hub.",
         "Supports the front of the motorcycle and provides steering-direction contact with the road.",
         "Rubber / alloy (illustrative)", ["fork", "brakingSystem"]),
        ("rearWheel", "Rear wheel", "Running gear", "wheel", "swingarm",
         "Rear wheel assembly connected to the swingarm.",
         "Transfers drive force to the road and supports the rear of the motorcycle.",
         "Rubber / alloy (illustrative)", ["swingarm", "brakingSystem", "rearSuspension"]),
        ("brakingSystem", "Braking system", "Running gear", "braking", "fork",
         "Front and rear hydraulic disc rotors and brake calipers (illustrative).",
         "Converts kinetic energy into thermal energy via friction to decelerate the motorcycle.",
         "Stainless steel rotor / alloy caliper (illustrative)", ["frontWheel", "rearWheel", "fork", "handlebar"]),
        ("engine", "Engine block", "Powertrain", "engine", "frame",
         "Conceptual single-cylinder engine with cooling fins.",
         "Converts fuel energy into mechanical power. Internal moving parts are not modelled.",
         "Aluminium (illustrative)", ["frame", "exhaust", "tank"]),
        ("exhaust", "Exhaust system", "Powertrain", "engine", "engine",
         "Exhaust header and silencer assembly.",
         "Routes exhaust gases away from the engine and reduces acoustic noise.",
         "Metal (illustrative)", ["engine", "frame"]),
        ("tank", "Fuel tank", "Body panels", "body", "frame",
         "Sculpted fuel tank shell above the engine.",
         "Stores fuel for the engine. Shows external tank shape only.",
         "Painted metal (illustrative)", ["frame", "engine", "seat"]),
        ("seat", "Rider seat", "Body panels", "body", "frame",
         "Seat and cushion assembly.",
         "Provides the rider with a supported seating position.",
         "Foam / upholstery (illustrative)", ["frame", "tank"]),
        ("fork", "Front fork", "Suspension", "suspension", "frame",
         "Twin front fork legs and upper triple clamp yoke.",
         "Connects the front wheel to the chassis and absorbs bumps while steering.",
         "Steel / aluminium (illustrative)", ["frame", "frontWheel", "handlebar", "headlight", "brakingSystem"]),
        ("rearSuspension", "Rear suspension", "Suspension", "suspension", "swingarm",
         "Rear shock absorber between frame and swingarm.",
         "Controls rear-wheel vertical travel and helps maintain tyre contact.",
         "Steel / alloy (illustrative)", ["frame", "swingarm", "rearWheel"]),
        ("handlebar", "Handlebar", "Controls", "control", "fork",
         "Handlebar with grips and hand control pods.",
         "Allows the rider to steer the front assembly and operate hand controls.",
         "Metal / rubber (illustrative)", ["fork", "headlight", "brakingSystem"]),
        ("headlight", "Headlight", "Electrical", "electrical", "fork",
         "Front lamp housing and optical lens.",
         "Illuminates the road ahead and improves motorcycle visibility.",
         "Polycarbonate lens / housing (illustrative)", ["fork", "handlebar"]),
    ]

    for key, name, grp, kind, parent, desc, func, mat, related in moto_parts:
        db.add(
            Component(
                vehicle_id=moto.id,
                part_key=key,
                name=name,
                group_name=grp,
                kind=kind,
                parent_part_key=parent,
                description=desc,
                primary_function=func,
                material=mat,
                material_verified=False,
                accuracy="illustrative",
                related_ids_json=json.dumps(related),
                specifications_json=json.dumps(
                    [{"label": "Verification", "value": "Illustrative concept", "verified": False}]
                ),
            )
        )

    car_parts = [
        ("chassis", "Skateboard chassis", "Structure", "frame", None,
         "Flat floorpan structural frame carrying battery pack and subframes.",
         "Provides torsional rigidity and crash load paths.",
         "Aluminium / steel (illustrative)", ["batteryPack", "frontDrive", "rearDrive", "bodyShell"]),
        ("batteryPack", "Battery pack enclosure", "Powertrain", "engine", "chassis",
         "Underfloor high-voltage traction battery housing (conceptual block).",
         "Stores electrical energy for traction motors while lowering center of gravity.",
         "Sealed alloy tray (illustrative)", ["chassis", "frontDrive", "rearDrive"]),
        ("frontDrive", "Front drive unit", "Powertrain", "engine", "chassis",
         "Front axle electric motor and reduction gearbox housing.",
         "Delivers front-axle propulsion and regenerative braking.",
         "Cast aluminium (illustrative)", ["batteryPack", "frontWheels", "steeringRack"]),
        ("rearDrive", "Rear drive unit", "Powertrain", "engine", "chassis",
         "Rear axle electric motor and inverter assembly.",
         "Provides primary rear traction torque.",
         "Cast aluminium (illustrative)", ["batteryPack", "rearWheels"]),
        ("frontWheels", "Front wheel pair", "Running gear", "wheel", "frontSuspension",
         "Left and right front wheels with directional tyres.",
         "Transfers steering inputs and front braking/drive loads to road.",
         "Rubber / alloy (illustrative)", ["frontSuspension", "brakingSystem"]),
        ("rearWheels", "Rear wheel pair", "Running gear", "wheel", "rearSuspension",
         "Left and right rear wheels.",
         "Supports rear axle mass and transmits rear propulsion torque.",
         "Rubber / alloy (illustrative)", ["rearSuspension", "brakingSystem"]),
        ("frontSuspension", "Front suspension arms", "Suspension", "suspension", "chassis",
         "Conceptual front wishbones and strut towers.",
         "Controls front wheel camber and isolates road bumps.",
         "Forged alloy (illustrative)", ["chassis", "frontWheels", "steeringRack"]),
        ("rearSuspension", "Rear suspension links", "Suspension", "suspension", "chassis",
         "Conceptual rear multi-link suspension cradle.",
         "Maintains rear wheel alignment under acceleration and cornering.",
         "Steel / alloy (illustrative)", ["chassis", "rearWheels", "rearDrive"]),
        ("brakingSystem", "Four-wheel disc brakes", "Running gear", "braking", "chassis",
         "Ventilated disc rotors and calipers at all four corners (illustrative).",
         "Provides hydraulic friction braking supplementing regeneration.",
         "Cast iron / alloy (illustrative)", ["frontWheels", "rearWheels"]),
        ("steeringRack", "Steering column & wheel", "Controls", "control", "chassis",
         "Steering rack, column shaft, and cockpit steering wheel.",
         "Translates driver steering angle into front wheel turn.",
         "Steel / composite (illustrative)", ["frontSuspension", "frontWheels"]),
        ("bodyShell", "Aerodynamic body shell", "Body panels", "body", "chassis",
         "Outer coupe body panels and canopy.",
         "Shapes aerodynamic airflow and protects cabin occupants.",
         "Composite / aluminium panels (illustrative)", ["chassis", "headlightCluster"]),
        ("headlightCluster", "LED lighting bars", "Electrical", "electrical", "bodyShell",
         "Front light blade and rear tail light bar.",
         "Provides forward road illumination and rear signaling.",
         "Polycarbonate / LED (illustrative)", ["bodyShell"]),
    ]

    for key, name, grp, kind, parent, desc, func, mat, related in car_parts:
        db.add(
            Component(
                vehicle_id=car.id,
                part_key=key,
                name=name,
                group_name=grp,
                kind=kind,
                parent_part_key=parent,
                description=desc,
                primary_function=func,
                material=mat,
                material_verified=False,
                accuracy="illustrative",
                related_ids_json=json.dumps(related),
                specifications_json=json.dumps(
                    [{"label": "Verification", "value": "Illustrative concept", "verified": False}]
                ),
            )
        )

    moto_doc = Document(
        id="src-conceptual-moto",
        vehicle_id=moto.id,
        title="MotoX-Ray Procedural Reference Model",
        section="Educational Architecture Overview",
        source_type="educational_reference",
        verified=False,
    )
    car_doc = Document(
        id="src-conceptual-car",
        vehicle_id=car.id,
        title="MotoX-Ray Procedural Car Chassis Reference",
        section="Conceptual EV Packaging Layout",
        source_type="educational_reference",
        verified=False,
    )
    db.add_all([moto_doc, car_doc])
    db.flush()

    for key, name, grp, _kind, parent, desc, func, mat, related in moto_parts:
        parent_text = f"It mounts to parent assembly '{parent}'." if parent else "It acts as the primary structural datum."
        rel_text = ", ".join(related)
        db.add(
            DocumentChunk(
                document_id=moto_doc.id,
                vehicle_id=moto.id,
                part_key=key,
                page=1,
                content=(
                    f"{name} ({grp}): {desc} Primary function: {func} "
                    f"{parent_text} Connected/related components include: {rel_text}. "
                    f"Illustrative material: {mat}. Specific OEM torque, clearance, and capacity values are unavailable."
                ),
            )
        )

    for key, name, grp, _kind, parent, desc, func, mat, related in car_parts:
        parent_text = f"It mounts to parent assembly '{parent}'." if parent else "It acts as the primary structural datum."
        rel_text = ", ".join(related)
        db.add(
            DocumentChunk(
                document_id=car_doc.id,
                vehicle_id=car.id,
                part_key=key,
                page=1,
                content=(
                    f"{name} ({grp}): {desc} Primary function: {func} "
                    f"{parent_text} Connected/related components include: {rel_text}. "
                    f"Illustrative material: {mat}. Specific OEM torque, voltage, and capacity values are unavailable."
                ),
            )
        )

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
