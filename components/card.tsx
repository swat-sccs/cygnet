"use client";
import { StudentOverlay } from "@prisma/client";
import UserImage from "./userimage";
import UserInfo from "./userinfo";

// A broad search lists over a thousand students. `content-visibility` lets the
// browser skip laying out and drawing the cards that are off screen; the sizes
// are the usual height of a card's content, so that scrolling stays steady.
const cardClass =
  "[content-visibility:auto] [contain-intrinsic-size:auto_278px] sm:[contain-intrinsic-size:auto_250px] group relative flex flex-col items-center text-center bg-surface border border-line rounded-2xl p-5 shadow-card transition duration-200 hover:shadow-card-hover hover:-translate-y-0.5 hover:border-line-2 h-full animate-rise";

export default function Card(props: StudentOverlay | any) {
  // In the settings preview (button) a hidden profile is still shown, dimmed,
  // so the student can see what they're hiding instead of a loading skeleton.
  const hiddenPreview = props.uid && props.button && !props.showProfile;
  if (props.uid && (props.showProfile || hiddenPreview)) {
    return (
      <div className={cardClass}>
        {hiddenPreview ? (
          <span className="absolute top-3 left-1/2 -translate-x-1/2 z-10 rounded-full bg-surface-2 border border-line px-2.5 py-0.5 text-xs font-medium text-fg-2 whitespace-nowrap">
            Hidden from search
          </span>
        ) : null}
        <div className={hiddenPreview ? "contents [&>*]:opacity-50" : "contents"}>
        <UserImage
          photo_path={props.showPhoto ? props.photoPath : "/placeholder.jpg"}
          button={props.button && props.showPhoto ? props.button : false}
          alt={`Photo of ${props.firstName} ${props.lastName}`}
        />
        <UserInfo
          firstName={props.firstName}
          lastName={props.lastName}
          gradYear={props.gradYear}
          dorm={(props.showDorm && props.dorm) ? props.dorm : "Room Not Shown"}
          dormRoom={props.showDorm ? props.dormRoom : ""}
          uid={props.uid}
          photoPath={props.showPhoto ? props.photoPath : "/placeholder.jpg"}
          showDorm={props.showDorm}
          showPhoto={props.showPhoto}
          showProfile={props.showProfile}
        />
        </div>
      </div>
    );
  }

  return (
    <div className={cardClass}>
      <UserImage />
      <UserInfo />
    </div>
  );
}
